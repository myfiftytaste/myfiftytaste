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
print("test_diary_merge OK")
