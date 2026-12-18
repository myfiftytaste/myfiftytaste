"""Fusion des 10 entrées du RSS avec le journal déjà connu (bride du 17/12/2026)."""
import build_user_wrapped as module


def entry(slug, iso, rating=None):
    return {"letterboxd_slug": slug, "logged_at_iso": iso, "user_rating": rating, "rss_poster_url": f"p/{slug}"}


rss = [entry(f"new-{i}", f"2026-12-{17 - i:02d}T20:00:00+00:00") for i in range(10)]
history = [entry(f"old-{i}", f"2026-11-{28 - i:02d}T21:30:00+00:00") for i in range(60)]
history.insert(0, entry("new-0", "2026-12-17T20:00:00+00:00", rating=2.0))  # déjà enregistré, note changée depuis
history.append(entry("rewatch", "2026-01-02T10:00:00+00:00"))

merged = module.merge_with_history(rss, history)
assert len(merged) == 50
assert [m["letterboxd_slug"] for m in merged[:10]] == [f"new-{i}" for i in range(10)]
assert merged[0]["user_rating"] is None  # l'entrée du RSS l'emporte sur la copie du journal
assert merged[10]["letterboxd_slug"] == "old-0" and merged[10]["logged_hour"] == 21 and merged[10]["logged_minute"] == 30
assert merged[10]["letterboxd_poster_url"] == "p/old-0"
assert all(merged[i]["logged_at_iso"] >= merged[i + 1]["logged_at_iso"] for i in range(49))

# Sans journal : le RSS seul, comme avant.
assert [m["letterboxd_slug"] for m in module.merge_with_history(rss, [])] == [f"new-{i}" for i in range(10)]
# Un même film revu : une seule entrée, la plus récente.
assert len(module.merge_with_history([entry("a", "2026-12-10T00:00:00+00:00")], [entry("a", "2026-03-01T00:00:00+00:00")])) == 1
# Entrée venue de l'export (slug synthétique, sans heure) : même film que le RSS -> une seule entrée, celle du RSS.
rss_film = {**entry("babylon", "2026-12-16T22:00:00+00:00"), "rss_tmdb_id": "615777", "logged_hour": 22, "logged_minute": 0}
export_film = {"letterboxd_slug": "tmdb-615777", "rss_tmdb_id": 615777, "logged_at_iso": "2026-12-16T00:00:00+00:00",
               "logged_hour": None, "logged_minute": None, "rss_poster_url": None}
other_export = {**export_film, "letterboxd_slug": "lbx-abc", "rss_tmdb_id": None, "film_title": "Inconnu", "year": 1999,
                "logged_at_iso": "2026-11-01T00:00:00+00:00"}
merged = module.merge_with_history([rss_film], [export_film, other_export])
assert [m["letterboxd_slug"] for m in merged] == ["babylon", "lbx-abc"]
assert merged[1]["logged_hour"] is None  # pas d'heure inventée pour l'export : exclue des stats d'heure de log
# Export plus récent que la plus ancienne entrée du RSS : ignoré (le RSS fait foi sur cette période).
late = {**other_export, "source": "export", "letterboxd_slug": "lbx-late", "film_title": "Faux", "logged_at_iso": "2026-12-17T12:00:00+00:00"}
assert [m["letterboxd_slug"] for m in module.merge_with_history([rss_film], [late])] == ["babylon"]
assert [m["letterboxd_slug"] for m in module.merge_with_history([], [late])] == ["lbx-late"]  # sans RSS : l'export seul
print("test_diary_merge OK")
