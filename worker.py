"""Worker V1 dynamique — traite les jobs de génération de profil.

Boucle infinie (runbook, phase 2) :
    prend un job 'queued' (verrouillage atomique via FOR UPDATE SKIP LOCKED,
      pour que deux workers ne puissent jamais traiter le même job)
    passe en 'running'
    pour chaque étape 1..8 du pipeline existant (build_full_profile.PIPELINE_STEPS) :
        met à jour current_step + step_label
        exécute l'étape (appelle les scripts existants tels quels, ne les
        réécrit pas)
    lit les sorties JSON du pipeline et les écrit dans profile_cache
    passe en 'done'
    en cas d'échec : 'error' + error_code

Où il tourne : un workflow GitHub Actions (.github/workflows/worker.yml), réveillé à la
demande par POST /api/profile (workflow_dispatch) et, en secours, par un cron. Chaque réveil
lance `python worker.py --drain` : il traite les jobs tant qu'il y en a, puis s'arrête.
Sans option, la boucle est infinie (usage local) ; `--once` ne traite qu'un job.

À vérifier EN LOCAL avant de toucher au workflow :
    1. insérer un job 'queued' à la main dans Neon
    2. python worker.py --drain
    3. observer current_step progresser de 1 à 8, puis le profil apparaître
       dans profile_cache

Les logs d'un workflow sont publics (dépôt public) : jamais de pseudo dedans, seulement
l'identifiant du job (voir redact()).

Classification des erreurs : distinction fine des 5 error_code à partir des
messages émis par les scripts existants (build_user_wrapped.py notamment) —
voir classify_error(). Le retry/backoff sur les 429 et erreurs réseau vit
dans scripts/build_user_wrapped.py (fetch_rss), pas ici : c'est l'étape qui
parle à Letterboxd.

Jobs zombies (phase 6 du runbook) : sweep_zombie_jobs(), appelé à chaque tour
de la boucle ci-dessous.
"""

from __future__ import annotations

import json
import os
import re
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Optional

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover
    load_dotenv = None

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = BASE_DIR / "data" / "output"

sys.path.insert(0, str(BASE_DIR / "scripts"))
from build_full_profile import PIPELINE_STEPS, USERNAME_RE  # noqa: E402
from build_monthly_snapshot import build_snapshot, current_month, current_week_start  # noqa: E402
from diary_identity import rss_doubles  # noqa: E402

POLL_INTERVAL_SECONDS = 3

# --drain ne prend plus de nouveau job passé ce délai : le workflow GitHub est coupé à 8 min
# (worker.yml), et un job coupé en plein calcul resterait « running » jusqu'au balayage des zombies.
# Les jobs restants seront pris par un autre run : chaque job créé réveille le workflow.
DRAIN_MAX_SECONDS = 6 * 60

# Un job 'running' depuis plus longtemps que ça est considéré zombie (le
# worker qui le traitait a été tué, typiquement un run GitHub Actions annulé ou arrêté par son timeout
# en plein pipeline) et repasse en 'error'. 15 min = marge au-dessus du pire
# cas réaliste : 2 fetch Letterboxd avec leur backoff plafonné (jusqu'à
# ~30 s chacun) + l'enrichissement TMDB de 50 films. 10 min s'est révélé trop
# juste et risquait de tuer des jobs encore légitimes.
ZOMBIE_JOB_TIMEOUT_MINUTES = 15

# error_code candidats, dans l'ordre de verification. Le premier motif qui
# matche le stderr d'une etape en echec l'emporte.
RSS_STATUS_RE = re.compile(r"RSS fetch failed \((\d+)\)")
RSS_STATUS_TO_ERROR_CODE = {
    404: "user_not_found",
    403: "profile_private",
    410: "profile_private",
    429: "rate_limited",
}
NO_FILMS_MARKERS = (
    "No /film/ items found in RSS",
    "Aucun film détecté",
)


EXCLUDED_USERNAMES_JSON = BASE_DIR / "data" / "processed" / "excluded_usernames.json"


def excluded_usernames() -> set[str]:
    """Liste d'exclusion (droit d'opposition), un pseudo en minuscules par entrée."""
    if not EXCLUDED_USERNAMES_JSON.exists():
        return set()
    return {str(name).lower() for name in json.loads(EXCLUDED_USERNAMES_JSON.read_text(encoding="utf-8"))}


def classify_error(stderr: str) -> str:
    # Retry/backoff épuisé (429 ou erreurs réseau à répétition) : marqueur
    # posé par fetch_rss() dans scripts/build_user_wrapped.py, à vérifier
    # avant la regex de statut HTTP ci-dessous (les deux peuvent apparaître
    # dans le même message).
    if "(rate_limited)" in stderr:
        return "rate_limited"
    match = RSS_STATUS_RE.search(stderr)
    if match:
        return RSS_STATUS_TO_ERROR_CODE.get(int(match.group(1)), "internal_error")
    if any(marker in stderr for marker in NO_FILMS_MARKERS):
        return "no_films"
    return "internal_error"


def database_url() -> str:
    if load_dotenv is not None:
        load_dotenv(BASE_DIR / ".env")
    url = (os.environ.get("DATABASE_URL") or "").strip()
    if not url:
        raise SystemExit("DATABASE_URL n'est pas définie (voir README.md).")
    # Même piège que scripts/migrate.py : certaines chaînes fournies par
    # l'hébergeur commencent par postgres:// et font échouer psycopg.
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    return url


def connect() -> psycopg.Connection:
    return psycopg.connect(database_url(), autocommit=True, row_factory=dict_row)


def claim_next_job(conn: psycopg.Connection) -> Optional[dict[str, Any]]:
    """Prend atomiquement le plus ancien job 'queued', ou None si la file est vide.

    Un seul aller-retour SQL : le SELECT interne verrouille et saute les
    lignes déjà verrouillées (SKIP LOCKED), l'UPDATE externe fait la
    transition d'état. Deux workers qui appellent ceci en même temps ne
    peuvent jamais récupérer le même job.
    """
    return conn.execute(
        """
        UPDATE job
        SET status = 'running', started_at = now()
        WHERE id = (
            SELECT id FROM job
            WHERE status = 'queued'
            ORDER BY created_at
            FOR UPDATE SKIP LOCKED
            LIMIT 1
        )
        RETURNING id, username, display_username
        """
    ).fetchone()


def sweep_zombie_jobs(conn: psycopg.Connection) -> None:
    """Repasse en 'error' tout job 'running' depuis plus de
    ZOMBIE_JOB_TIMEOUT_MINUTES : sans ça, un run GitHub Actions arrêté en plein
    job laisse l'utilisateur devant un écran de chargement éternel, puisque
    plus aucun worker ne mettra jamais ce job à jour.

    Appelé à chaque tour de boucle plutôt qu'un cron séparé : le nouveau
    worker qui démarre après un redéploiement s'auto-guérit dès son premier
    passage, sans infra supplémentaire. UPDATE ... WHERE utilise l'index
    partiel job_running_started_at_idx (migrations/001_initial_schema.sql),
    posé pour cet usage.
    """
    zombies = conn.execute(
        """
        UPDATE job
        SET status = 'error', error_code = 'internal_error', finished_at = now()
        WHERE status = 'running'
          AND started_at < now() - (%s * interval '1 minute')
        RETURNING id, username
        """,
        (ZOMBIE_JOB_TIMEOUT_MINUTES,),
    ).fetchall()
    for zombie in zombies:
        print(f"[job {zombie['id']}] zombie repassé en error", file=sys.stderr, flush=True)


def update_progress(conn: psycopg.Connection, job_id: str, index: int, label: str) -> None:
    conn.execute(
        "UPDATE job SET current_step = %s, step_label = %s WHERE id = %s",
        (index, label, job_id),
    )


def run_step(username: str, script: str, extra: list[str]) -> subprocess.CompletedProcess:
    command = [sys.executable, str(BASE_DIR / "scripts" / script), username, *extra]
    return subprocess.run(command, cwd=BASE_DIR, capture_output=True, text=True)


def load_json(path: Path) -> Optional[dict[str, Any]]:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


CACHED_FILM_FIELDS = (
    "title", "rss_title", "year", "letterboxd_slug", "letterboxd_url", "rss_poster_url", "rss_tmdb_id",
    "user_rating", "watched_at", "logged_at_iso", "has_review", "review_word_count",
    "watches", "average_rating", "runtime", "genres", "countries", "directors", "source", "tmdb_votes",
)

# Une fiche TMDB compacte par film (votes, réalisation, 4 premiers rôles) : sert au tri « popularité »
# de Ma liste et aux Fixettes. Le cache vit le temps d'un run GitHub Actions.
TMDB_DETAILS_CACHE = BASE_DIR / "data" / "cache" / "tmdb_compact_details.json"


def load_tmdb_details(films: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Fiches TMDB compactes des films, par id TMDB. Au mieux : sans clé ou en cas d'échec, ce qui manque reste absent."""
    from fixettes import compact_details
    from recommendation_candidates_tmdb import get_tmdb_client

    client = get_tmdb_client()
    if client is None:
        return {}
    cache = json.loads(TMDB_DETAILS_CACHE.read_text(encoding="utf-8")) if TMDB_DETAILS_CACHE.exists() else {}
    for film in films:
        key = str(film.get("rss_tmdb_id") or "")
        if key and key not in cache:
            detail = client.get(f"/movie/{key}", {"append_to_response": "credits"})
            if detail:
                cache[key] = compact_details(detail)
    TMDB_DETAILS_CACHE.parent.mkdir(parents=True, exist_ok=True)
    TMDB_DETAILS_CACHE.write_text(json.dumps(cache), encoding="utf-8")
    return cache


def finalize_success(conn: psycopg.Connection, job: dict[str, Any], username: str) -> None:
    display_profile = load_json(OUTPUT_DIR / f"{username}_display_profile.json")
    if display_profile is None:
        raise RuntimeError(f"display_profile introuvable pour '{username}' après un pipeline réussi")
    metrics = load_json(OUTPUT_DIR / f"{username}_profile_metrics.json")
    recommendations = load_json(OUTPUT_DIR / f"{username}_recommendations.json")
    wrapped_films = (load_json(OUTPUT_DIR / f"{username}_wrapped.json") or {}).get("films") or []
    # Sous-ensemble utile à l'onglet « Mes 50 films » (lot 14), pas tout le wrapped.
    try:
        from fixettes import compute_fixettes

        details = load_tmdb_details(wrapped_films)
        for film in wrapped_films:
            votes = (details.get(str(film.get("rss_tmdb_id"))) or {}).get("votes")
            if votes is not None:
                film["tmdb_votes"] = votes
        display_profile["fixettes"] = compute_fixettes(wrapped_films, details)
    except Exception as error:  # noqa: BLE001 - données de confort (popularité, Fixettes), jamais bloquantes
        print(f"[job {job['id']}] fiches TMDB indisponibles (non bloquant) : {error}", file=sys.stderr, flush=True)
    films = [{key: film.get(key) for key in CACHED_FILM_FIELDS} for film in wrapped_films]

    with conn.transaction():
        conn.execute(
            """
            INSERT INTO profile_cache (username, display_username, display_profile, metrics, recommendations, films, generated_at)
            VALUES (%s, %s, %s, %s, %s, %s, now())
            ON CONFLICT (username) DO UPDATE SET
                display_username = EXCLUDED.display_username,
                display_profile  = EXCLUDED.display_profile,
                metrics          = EXCLUDED.metrics,
                recommendations  = EXCLUDED.recommendations,
                films            = EXCLUDED.films,
                generated_at     = now()
            """,
            (
                username.lower(),
                username,
                Jsonb(display_profile),
                Jsonb(metrics) if metrics is not None else None,
                Jsonb(recommendations) if recommendations is not None else None,
                Jsonb(films),
            ),
        )
        conn.execute(
            "UPDATE job SET status = 'done', finished_at = now() WHERE id = %s",
            (job["id"],),
        )

    # Best-effort, hors de la transaction ci-dessus : le Hall of Fame et le
    # journal de génération sont des fonctionnalités secondaires, un bug
    # dans l'une ne doit jamais faire échouer une génération de profil par
    # ailleurs réussie, ni bloquer l'autre. Deux try/except séparés plutôt
    # qu'un seul.
    try:
        freeze_monthly_snapshot(conn, job, username)
    except Exception as error:  # noqa: BLE001 - best-effort assumé, voir commentaire ci-dessus
        print(f"[job {job['id']}] échec du gel du snapshot HOF (non bloquant) : {redact(str(error), username)}", file=sys.stderr, flush=True)

    try:
        write_generation_log(conn, username, display_profile, metrics, recommendations, wrapped_films)
    except Exception as error:  # noqa: BLE001 - best-effort assumé, voir commentaire ci-dessus
        print(f"[job {job['id']}] échec de l'écriture generation_log (non bloquant) : {redact(str(error), username)}", file=sys.stderr, flush=True)


def write_generation_log(
    conn: psycopg.Connection,
    username: str,
    display_profile: dict[str, Any],
    metrics: Optional[dict[str, Any]],
    recommendations: Optional[dict[str, Any]] = None,
    films: Optional[list[dict[str, Any]]] = None,
) -> None:
    """Écrit une ligne append-only dans generation_log (migrations/003) : jamais
    modifiée ni supprimée ensuite, une par génération réussie. Une colonne par
    métrique plutôt que du JSON — pensé pour un SELECT * exporté tel quel en CSV
    (voir aussi la vue v_generation_export, qui reformate pour l'export).

    Ne recharge aucun fichier : réutilise display_profile/metrics déjà chargés
    par finalize_success() pour profile_cache, aucune raison de relire le disque
    une seconde fois pour les mêmes données.
    """

    def top_names(pairs: Optional[list[list[Any]]], limit: int = 5) -> Optional[str]:
        # pairs vient de Counter.most_common() côté pipeline : [[nom, count], ...].
        # Chaîne texte jointe par virgules plutôt que du JSON, comme demandé.
        if not pairs:
            return None
        return ", ".join(str(name) for name, _count in pairs[:limit])

    hero = display_profile.get("hero") or {}
    quality = display_profile.get("profile_quality") or {}
    avg_rating = (display_profile.get("average_rating_summary") or {}).get("value")

    metrics = metrics or {}
    radar = metrics.get("radar_scores") or {}
    mainstream = radar.get("mainstreamness") or {}
    oldness = radar.get("oldness") or {}
    endurance = radar.get("endurance") or {}
    reviewness = radar.get("reviewness") or {}
    rating_personality = metrics.get("rating_personality") or {}
    niche_profile = metrics.get("niche_profile") or {}
    genre_dna = metrics.get("genre_dna") or {}
    country_passport = metrics.get("country_passport") or {}
    runtime_profile = metrics.get("runtime_profile") or {}
    most_repeated_director = (metrics.get("director_recurrence") or {}).get("most_repeated_director") or {}
    coverage = metrics.get("coverage") or {}
    reco_list = (recommendations or {}).get("recommendations") or []

    conn.execute(
        """
        INSERT INTO generation_log (
            username, display_username, detected_films_count, profile_quality_status,
            primary_archetype, average_rating, rating_gap_vs_letterboxd,
            mainstreamness_pct, mainstreamness_score,
            average_release_year, oldness_score, earliest_film_year, latest_film_year,
            average_runtime_minutes, endurance_score, total_runtime_minutes,
            review_count, reviewness_score, niche_index,
            dominant_genre, dominant_genre_share, top_genres,
            dominant_country, top_countries,
            most_repeated_director, most_repeated_director_film_count,
            mainstream_median_views,
            social_coverage, metadata_coverage, film_slugs, reco_slugs
        ) VALUES (
            %s, %s, %s, %s,
            %s, %s, %s,
            %s, %s,
            %s, %s, %s, %s,
            %s, %s, %s,
            %s, %s, %s,
            %s, %s, %s,
            %s, %s,
            %s, %s,
            %s,
            %s, %s, %s, %s
        )
        """,
        (
            username.lower(),
            username,
            hero.get("detected_films_count"),
            quality.get("status"),
            hero.get("primary_archetype"),
            avg_rating,
            rating_personality.get("paired_average_difference"),
            mainstream.get("raw_value"),
            mainstream.get("value_5"),
            oldness.get("average_year"),
            oldness.get("value_5"),
            oldness.get("earliest_year"),
            oldness.get("latest_year"),
            runtime_profile.get("runtime_average"),
            endurance.get("value_5"),
            runtime_profile.get("runtime_total"),
            reviewness.get("review_count"),
            reviewness.get("value_5"),
            niche_profile.get("niche_index"),
            genre_dna.get("dominant_genre"),
            genre_dna.get("dominant_genre_share"),
            top_names(genre_dna.get("top_genres")),
            country_passport.get("dominant_country"),
            top_names(country_passport.get("top_countries")),
            most_repeated_director.get("director"),
            most_repeated_director.get("count"),
            mainstream.get("median_views"),
            coverage.get("social_coverage"),
            coverage.get("confirmed_metadata_coverage"),
            ",".join(film.get("letterboxd_slug") or "" for film in films or []) or None,
            ",".join(reco.get("slug") or "" for reco in reco_list) or None,
        ),
    )


# Gel hebdomadaire (décision du 23/11/2026) : à partir de ce mois, l'instantané du mois est
# rafraîchi à la première visite de chaque semaine (lundi, heure de Paris) ; le classement du mois
# lit donc la dernière semaine où la personne est venue. Sans visite, l'instantané précédent reste.
# Avant ce mois, règle d'origine : figé à la première génération du mois.
WEEKLY_FREEZE_FROM_MONTH = "2026-12"


def freeze_monthly_snapshot(conn: psycopg.Connection, job: dict[str, Any], username: str) -> None:
    """Gèle l'instantané Hall of Fame du mois en cours (monthly_snapshot).

    Première visite du mois : création. Visites suivantes : à partir de
    WEEKLY_FREEZE_FROM_MONTH, l'instantané est remplacé une fois par semaine, à la
    première génération de la semaine ; les autres générations de la semaine n'y
    touchent pas. first_seen_at (« Membre depuis », départage) et le choix
    opted_in ne changent jamais. Avant ce mois : ON CONFLICT DO NOTHING, comme
    avant le 23/11/2026.

    build_snapshot() lit les mêmes fichiers data/output/{username}_*.json que
    finalize_success() vient de lire pour profile_cache : le pipeline venant
    de réussir, ils sont garantis présents.
    """
    month = current_month()
    week = current_week_start()
    snapshot = build_snapshot(username, month)
    on_conflict = (
        """DO UPDATE SET
            display_username      = EXCLUDED.display_username,
            metrics_snapshot      = EXCLUDED.metrics_snapshot,
            continent_consumption = EXCLUDED.continent_consumption,
            continent_films       = EXCLUDED.continent_films,
            week_start            = EXCLUDED.week_start,
            refreshed_at          = now()
        WHERE monthly_snapshot.week_start IS NULL OR monthly_snapshot.week_start < EXCLUDED.week_start"""
        if month >= WEEKLY_FREEZE_FROM_MONTH
        else "DO NOTHING"
    )
    conn.execute(
        f"""
        INSERT INTO monthly_snapshot
            (month, username, display_username, first_seen_at, metrics_snapshot, continent_consumption,
             continent_films, week_start, refreshed_at)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, now())
        ON CONFLICT (month, username) {on_conflict}
        """,
        (
            month,
            username.lower(),
            username,
            snapshot["first_seen_at"],
            Jsonb(snapshot["metrics_snapshot"]),
            Jsonb(snapshot["continent_consumption"]),
            Jsonb(snapshot["continent_films"]),
            week,
        ),
    )


def redact(text: str, *names: Optional[str]) -> str:
    """Remplace chaque pseudo par <pseudo> : les logs du worker sont publics (audit #6)."""
    for name in {n for n in names if n}:
        text = re.sub(re.escape(name), "<pseudo>", text, flags=re.IGNORECASE)
    return text


def finalize_error(conn: psycopg.Connection, job: dict[str, Any], error_code: str, message: str) -> None:
    conn.execute(
        "UPDATE job SET status = 'error', error_code = %s, finished_at = now() WHERE id = %s",
        (error_code, job["id"]),
    )
    message = redact(message, job.get("username"), job.get("display_username"))
    print(f"[job {job['id']}] échec ({error_code}) : {message}", file=sys.stderr, flush=True)


DIARY_HISTORY_LIMIT = 120  # assez pour retrouver 50 films distincts malgré les revisionnages


def write_diary_history(conn: psycopg.Connection, username: str) -> None:
    """Écrit le journal déjà connu du membre pour que build_user_wrapped.py complète les
    10 entrées du RSS (bride du 17/12/2026). Sans table ou sans historique : rien, le RSS seul."""
    path = OUTPUT_DIR / f"{username}_diary_history.json"
    path.unlink(missing_ok=True)
    rows = conn.execute(
        "SELECT film FROM member_diary WHERE username = %s ORDER BY logged_at DESC NULLS LAST LIMIT %s",
        (username.lower(), DIARY_HISTORY_LIMIT),
    ).fetchall()
    if rows:
        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps([r["film"] for r in rows], ensure_ascii=False), encoding="utf-8")


def save_rss_entries(conn: psycopg.Connection, username: str, items: Optional[list[dict[str, Any]]] = None) -> None:
    """Garde chaque entrée vue dans le RSS : une entrée = un film à une date de log. Le RSS remplace
    la même séance venue de l'export ou de l'ancien cache (plus complet : heure, slug, affiche)."""
    if items is None:
        items = load_json(OUTPUT_DIR / f"{username}_rss_items.json") or []
    user = username.lower()
    with conn.transaction():
        for it in items:
            slug = it.get("letterboxd_slug")
            if not slug:
                continue
            iso = it.get("logged_at_iso")
            conn.execute(
                """
                INSERT INTO member_diary (username, entry_key, logged_at, film, source)
                VALUES (%s, %s, %s, %s, 'rss')
                ON CONFLICT (username, entry_key) DO UPDATE SET film = EXCLUDED.film, logged_at = EXCLUDED.logged_at, source = 'rss'
                """,
                (user, f"{slug}|{iso or ''}", iso, Jsonb(it)),
            )
        rows = conn.execute("SELECT entry_key, film, source FROM member_diary WHERE username = %s", (user,)).fetchall()
        doubles = rss_doubles(rows)
        if doubles:
            conn.execute("DELETE FROM member_diary WHERE username = %s AND entry_key = ANY(%s)", (user, doubles))


def sweep_member_rss(conn: psycopg.Connection) -> None:
    """Lit le RSS de chaque membre (profil en cache) et garde ses entrées, sans recalculer le profil :
    avec le flux limité à 10 entrées, rien ne se perd tant qu'un membre logue moins de 10 films entre
    deux passages (.github/workflows/rss.yml, tous les 3 jours)."""
    from build_user_wrapped import fetch_rss, rss_items

    excluded = excluded_usernames()
    rows = conn.execute("SELECT username, display_username FROM profile_cache ORDER BY username").fetchall()
    saved = failed = 0
    for row in rows:
        if row["username"] in excluded:
            continue
        name = row["display_username"] or row["username"]
        try:
            save_rss_entries(conn, name, rss_items(fetch_rss(name)))
            saved += 1
        except Exception as error:  # noqa: BLE001 - un compte supprimé ou privé ne bloque pas les autres
            failed += 1
            print(f"RSS non lu : {redact(str(error), name)}", file=sys.stderr, flush=True)
            if "(rate_limited)" in str(error):
                # Letterboxd refuse cette machine (429) : insister pour les autres membres n'y changera rien.
                print("Letterboxd limite les requêtes : arrêt, prochain passage dans 3 jours.", file=sys.stderr, flush=True)
                break
    print(f"RSS des membres : {saved} lu(s), {failed} en échec.", flush=True)


def process_job(conn: psycopg.Connection, job: dict[str, Any]) -> None:
    job_id = job["id"]
    username = job["display_username"] or job["username"]
    print(f"\n=== job {job_id} ===", flush=True)

    if not USERNAME_RE.fullmatch(username):
        finalize_error(conn, job, "user_not_found", "pseudo invalide")
        return

    # Pseudos dont la personne a demandé à ne plus être calculée (page Confidentialité).
    if username.lower() in excluded_usernames():
        finalize_error(conn, job, "user_not_found", "pseudo exclu à la demande de la personne")
        return

    try:
        write_diary_history(conn, username)
    except Exception as error:  # noqa: BLE001 - sans journal (migration 015 absente), le RSS seul suffit
        print(f"[job {job_id}] journal indisponible (non bloquant) : {redact(str(error), username)}", file=sys.stderr, flush=True)

    for index, (label, script, extra) in enumerate(PIPELINE_STEPS, start=1):
        update_progress(conn, job_id, index, label)
        print(f"[{index}/{len(PIPELINE_STEPS)}] {label}", flush=True)

        result = run_step(username, script, extra)
        if result.stdout:
            print(redact(result.stdout, username), end="")
        if result.returncode != 0:
            if result.stderr:
                print(redact(result.stderr, username), file=sys.stderr, end="")
            error_code = classify_error(result.stderr or "")
            finalize_error(conn, job, error_code, f"étape {index}/8 ({script}), code {result.returncode}")
            return

    # Avant le cache : même si l'écriture du profil échoue, les entrées vues ne sont pas perdues.
    try:
        save_rss_entries(conn, username)
    except Exception as error:  # noqa: BLE001 - le profil passe avant ; journal rattrapé au prochain calcul
        print(f"[job {job_id}] journal non enregistré (non bloquant) : {redact(str(error), username)}", file=sys.stderr, flush=True)

    try:
        finalize_success(conn, job, username)
    except Exception as error:  # noqa: BLE001 - toute erreur ici doit debloquer le job, pas planter le worker
        finalize_error(conn, job, "internal_error", str(error))
        return

    print(f"[job {job_id}] terminé", flush=True)


_shutdown_requested = False


def _request_shutdown(signum: int, frame: Any) -> None:
    global _shutdown_requested
    _shutdown_requested = True
    print("\nSignal d'arrêt reçu, fin après le job en cours...", flush=True)


def main() -> None:
    signal.signal(signal.SIGINT, _request_shutdown)
    signal.signal(signal.SIGTERM, _request_shutdown)

    if "--rss" in sys.argv[1:]:
        sweep_member_rss(connect())
        return

    once = "--once" in sys.argv[1:]
    drain = "--drain" in sys.argv[1:]

    conn = connect()
    mode = " (mode --once)" if once else " (mode --drain)" if drain else ""
    print("Worker démarré, en attente de jobs 'queued'..." + mode, flush=True)

    drain_deadline = time.monotonic() + DRAIN_MAX_SECONDS
    while not _shutdown_requested:
        if drain and time.monotonic() > drain_deadline:
            print("Limite de temps du mode --drain atteinte, la suite sera traitée par un autre run.", flush=True)
            break
        sweep_zombie_jobs(conn)
        job = claim_next_job(conn)
        if job is None:
            if once or drain:
                print("Aucun job en attente.", flush=True)
                break
            time.sleep(POLL_INTERVAL_SECONDS)
            continue

        try:
            process_job(conn, job)
        except Exception as error:  # noqa: BLE001 - filet de securite ultime
            # process_job capture déjà ses propres échecs ; ceci ne devrait
            # normalement jamais s'exécuter. Sans ce filet, un bug ici
            # laisserait le job coincé en 'running' pour toujours.
            print(
                f"[job {job['id']}] erreur worker inattendue : {redact(str(error), job.get('username'), job.get('display_username'))}",
                file=sys.stderr,
                flush=True,
            )
            try:
                finalize_error(conn, job, "internal_error", str(error))
            except Exception:  # noqa: BLE001
                pass

        if once:
            break

    print("Worker arrêté proprement.", flush=True)


if __name__ == "__main__":
    main()
