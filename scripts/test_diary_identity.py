"""Règle d'identité des entrées de journal (scripts/diary_identity.py)."""
from diary_identity import same_film, same_session, title_key

rss = {"rss_title": "Babylon, 2022 - ★★★★", "year": 2022, "letterboxd_slug": "babylon", "rss_tmdb_id": "615777",
       "film_title": "Babylon", "watched_date": "2023-01-22", "logged_at_iso": "2023-01-22T21:10:00+00:00"}
export = {"rss_title": "Babylon, 2022 - ★★★★", "year": 2022, "letterboxd_slug": "tmdb-615777", "rss_tmdb_id": 615777,
          "film_title": "Babylon", "watched_date": "2023-01-22", "logged_at_iso": "2023-01-22T00:00:00+00:00"}
cache = {"rss_title": "Babylon, 2022 - ★★★★", "year": 2022, "letterboxd_slug": "babylon", "rss_tmdb_id": "615777",
         "logged_at_iso": "2023-01-23T00:30:00+00:00"}  # pas de date de visionnage, log après minuit UTC
assert title_key(rss) == title_key(cache) == "babylon|2022"
assert same_session(rss, export) and same_session(export, cache)
assert not same_session(rss, {**export, "watched_date": "2024-05-01", "logged_at_iso": "2024-05-01T00:00:00+00:00"})  # revisionnage
assert not same_film(rss, {**export, "rss_tmdb_id": 999})  # TMDB différent : film différent, même titre
remake = {"film_title": "Fame", "year": 2009, "rss_title": "Fame, 2009"}
assert not same_film({"film_title": "Fame", "year": 1980, "rss_title": "Fame, 1980"}, remake)
assert same_film({"rss_title": "Estômago: A Gastronomic Story, 2007", "year": 2007}, {"film_title": "Estomago: a gastronomic story", "year": 2007})
assert not same_session({**cache, "logged_at_iso": "2023-01-25T10:00:00+00:00"}, export)  # 3 jours d'écart
print("test_diary_identity OK")

from diary_identity import rss_doubles
rows = [
    {"entry_key": "babylon|2023-01-22T21:10:00+00:00", "source": "rss", "film": rss},
    {"entry_key": "export:abc", "source": "export", "film": export},
    {"entry_key": "babylon|2023-01-23T00:30:00+00:00", "source": "cache", "film": cache},
    {"entry_key": "export:def", "source": "export", "film": {**export, "watched_date": "2024-05-01", "logged_at_iso": "2024-05-01T12:00:00+00:00"}},
    {"entry_key": "export:ghi", "source": "export", "film": remake},
]
assert rss_doubles(rows) == ["export:abc", "babylon|2023-01-23T00:30:00+00:00"]
print("rss_doubles OK")
