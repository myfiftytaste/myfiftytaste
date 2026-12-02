"""Mesure du rapprochement export Letterboxd -> TMDB pour le wrapped 2026 (test du 02/12/2026).

Pour chaque film du journal 2026 (titre + année, comme dans l'export), on cherche le film sur TMDB avec la
recherche et la vérification déjà utilisées par build_display_profile.py, puis on contrôle :
  - contre le RSS (identifiant TMDB exact fourni par Letterboxd) pour les films qui y figurent ;
  - contre la Megabank (mêmes réalisateurs ?) quand le film y est retrouvé sans ambiguïté.
Rien n'est écrit en base. Résultat : résumé GitHub Actions + fichier JSON détaillé.

Usage : TMDB_API_KEY=... python scripts/measure_tmdb_matching.py data/tests/tanguytare_journal_2026.csv tanguytare
"""
from __future__ import annotations

import csv
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import feedparser
import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_display_profile import tmdb_search_candidates, verify_tmdb_candidate  # noqa: E402

BASE = Path(__file__).resolve().parent.parent
KEY = os.environ["TMDB_API_KEY"]


def norm(value: str) -> str:
    text = unicodedata.normalize("NFKD", str(value)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "", text)


def pick(title: str, year: int) -> tuple[str, dict | None, list[dict]]:
    """Retourne (statut, candidat retenu, candidats vérifiés). Plusieurs candidats valables = ambigu, sans deviner."""
    candidates = tmdb_search_candidates(title, year, KEY, {})
    checks = [(c, verify_tmdb_candidate(c, title, year, "tmdb_search")) for c in candidates]
    ok = [(c, v) for c, v in checks if v["status"] == "verified"]
    if not ok:
        # Titre court dans l'export, sous-titre chez TMDB (« Glass Onion » / « Glass Onion: A Knives Out Mystery »).
        sub = [c for c in candidates if norm(str(c.get("title") or "").split(":")[0]) == norm(title)
               and verify_tmdb_candidate(c, title, year, "")["match"]["year_delta"] in (0, 1)]
        if len(sub) == 1 and (sub[0].get("vote_count") or 0) >= 20:
            return ("vérifié (sous-titre)", sub[0], sub)
        # Même titre exact, seul candidat, année décalée de 2 ou 3 ans (festival vs sortie) : accepté.
        same = [c for c in candidates if norm(c.get("title") or "") == norm(title) or norm(c.get("original_title") or "") == norm(title)]
        delta = verify_tmdb_candidate(same[0], title, year, "")["match"]["year_delta"] if len(same) == 1 else None
        if delta is not None and delta <= 3:
            return ("vérifié (année décalée)", same[0], same)
        return ("introuvable" if not candidates else "ambigu", None, [(c) for c in candidates[:4]])
    if len(ok) == 1:
        return ("vérifié", ok[0][0], [c for c, _ in ok])
    exact = [(c, v) for c, v in ok if v["match"]["year_delta"] == 0 and v["match"]["confidence"] == 1.0]
    if len(exact) == 1:
        return ("vérifié", exact[0][0], [c for c, _ in ok])
    # Homonymes : on ne tranche que si un candidat écrase les autres en notoriété (votes TMDB).
    by_votes = sorted((c for c, _ in ok), key=lambda c: c.get("vote_count") or 0, reverse=True)
    top, second = by_votes[0].get("vote_count") or 0, by_votes[1].get("vote_count") or 0
    if top >= 50 and top >= 10 * max(second, 1):
        return ("vérifié (notoriété)", by_votes[0], by_votes)
    return ("ambigu", None, [c for c, _ in ok])


def directors(tmdb_id: int) -> tuple[set[str], int | None]:
    r = requests.get(f"https://api.themoviedb.org/3/movie/{tmdb_id}", params={"api_key": KEY, "append_to_response": "credits"}, timeout=10)
    r.raise_for_status()
    data = r.json()
    crew = [p["name"] for p in (data.get("credits") or {}).get("crew", []) if p.get("job") == "Director"]
    # Genre TMDB : 0 non renseigné, 1 femme, 2 homme, 3 non-binaire.
    genders = [p.get("gender", 0) for p in (data.get("credits") or {}).get("crew", []) if p.get("job") == "Director"]
    meta = {"directors": crew, "director_genders": genders, "genres": [g["name"] for g in data.get("genres") or []],
            "countries": [c["iso_3166_1"] for c in data.get("production_countries") or []], "poster_path": data.get("poster_path")}
    return {norm(n) for n in crew}, data.get("runtime") or None, meta


def megabank_index() -> dict:
    mb = json.loads((BASE / "data/processed/megabank_clean.json").read_text(encoding="utf-8"))
    by_title = defaultdict(list)
    for m in mb:
        by_title[norm(m["title"])].append(m)
    return by_title


def megabank_match(by_title: dict, title: str, year: int) -> dict | None:
    # Même règle stricte que l'aperçu : slug avec l'année, ou slug sans année pour un film ancien (<= 2012).
    for m in by_title.get(norm(title), []):
        found = re.search(r"-(\d{4})$", m["letterboxd_slug"])
        if found and int(found.group(1)) == year:
            return m
    bare = [m for m in by_title.get(norm(title), []) if not re.search(r"-\d{4}$", m["letterboxd_slug"])]
    return bare[0] if len(bare) == 1 and year <= 2012 else None


def main() -> None:
    journal, username = sys.argv[1], sys.argv[2]
    with open(journal, encoding="utf-8") as f:
        films = sorted({(r["Name"], int(r["Year"])) for r in csv.DictReader(f) if r["Year"]})

    feed = feedparser.parse(requests.get(f"https://letterboxd.com/{username}/rss/", timeout=15).text)
    truth = {}
    for e in feed.entries:
        if e.get("tmdb_movieid") and e.get("letterboxd_filmyear"):
            truth[(e.get("letterboxd_filmtitle"), int(e["letterboxd_filmyear"]))] = int(e["tmdb_movieid"])

    by_title = megabank_index()
    rows = []
    for title, year in films:
        status, chosen, ok = pick(title, year)
        row = {"titre": title, "annee": year, "statut": status, "tmdb_id": chosen and chosen["id"],
               "tmdb_titre": chosen and chosen.get("title"), "candidats": [(c["id"], c.get("title"), c.get("release_date"), c.get("vote_count")) for c in ok][:4]}
        if (title, year) in truth:
            row["rss_id"] = truth[(title, year)]
            row["rss"] = "juste" if chosen and chosen["id"] == row["rss_id"] else ("faux" if chosen else "non tranché")
            row["statut_final"] = "identifiant RSS"
            chosen = {"id": row["rss_id"]}
        else:
            row["statut_final"] = status
        if chosen:
            dirs, runtime, meta = directors(chosen["id"])
            row["duree_tmdb"] = runtime
            row["tmdb_id"] = chosen["id"]
            row.update(meta)
            m = megabank_match(by_title, title, year)
            if m and m.get("directors"):
                row["megabank"] = "mêmes réalisateurs" if dirs & {norm(d) for d in m["directors"]} else "réalisateurs différents"
        rows.append(row)

    n = len(rows)
    st = Counter(r["statut"] for r in rows)
    fin = Counter(r["statut_final"] for r in rows)
    sure = n - fin["ambigu"] - fin["introuvable"]
    rss = Counter(r["rss"] for r in rows if "rss" in r)
    mbk = Counter(r["megabank"] for r in rows if "megabank" in r)
    lines = [
        f"## Rapprochement TMDB du journal 2026 de {username}", "",
        f"- Films distincts : **{n}**",
        f"- **Chaîne complète (RSS puis recherche) : {sure} films rattachés ({sure / n:.0%})** : " + ", ".join(f"{k} {v}" for k, v in fin.most_common()),
        f"- Recherche seule : " + ", ".join(f"{k} {v}" for k, v in st.most_common()),
        f"- Recherche seule contrôlée sur les {sum(rss.values())} films du RSS : justes {rss['juste']}, faux {rss['faux']}, non tranchés {rss['non tranché']}",
        f"- Contrôle Megabank ({sum(mbk.values())} films) : mêmes réalisateurs {mbk['mêmes réalisateurs']}, différents {mbk['réalisateurs différents']}",
        f"- Durée connue via TMDB : {sum(1 for r in rows if r.get('duree_tmdb'))} films", "",
        "### À regarder", "", "| Film | Statut | Détail |", "|---|---|---|",
    ]
    for r in rows:
        if r["statut"] != "vérifié" or r.get("rss") == "faux" or r.get("megabank") == "réalisateurs différents":
            if r["statut_final"] == "identifiant RSS" and r.get("rss") != "faux":
                continue
            detail = f"RSS {r.get('rss_id')} ; " if r.get("rss") == "faux" else ""
            detail += f"{r.get('megabank', '')} ; candidats {r['candidats']}"
            lines.append(f"| {r['titre']} ({r['annee']}) | {r['statut']}{' / RSS ' + r['rss'] if 'rss' in r else ''} | {detail} |")
    report = "\n".join(lines)
    print(report)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text(report, encoding="utf-8")
    Path("tmdb_matching.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    # Copie compacte dans le journal : l'artefact n'est pas téléchargeable depuis l'environnement de Claude.
    print("JSONROWS " + json.dumps([{k: r.get(k) for k in ("titre", "annee", "statut_final", "tmdb_id", "duree_tmdb", "genres", "countries", "directors", "director_genders", "poster_path")} for r in rows], ensure_ascii=False))


if __name__ == "__main__":
    main()
