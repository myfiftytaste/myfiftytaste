-- Journal des membres (17/12/2026).
-- Le flux RSS de Letterboxd ne renvoie plus que 10 entrées de journal (constaté sur
-- plusieurs comptes le 17/12/2026, premiers profils touchés le 11/12) au lieu de 50.
-- Chaque entrée vue une fois est gardée ici : le worker complète les 10 entrées du
-- RSS avec ce journal pour retrouver les 50 dernières.
--
-- `film` reprend les champs d'une entrée du pipeline (scripts/build_user_wrapped.py :
-- rss_title, letterboxd_slug, letterboxd_url, logged_at_iso, user_rating, year,
-- has_review, review_word_count, rss_tmdb_id, rss_poster_url...). Jamais le texte
-- des critiques.
-- Une entrée = un film à une date de log (`slug|date`) : un revisionnage est une autre entrée.
-- Conservation : tant que le profil existe (scripts/purge_retention.py), suppression
-- sur demande (scripts/delete_user_data.py).

CREATE TABLE IF NOT EXISTS member_diary (
    username      text        NOT NULL,
    entry_key     text        NOT NULL,
    logged_at     timestamptz,
    film          jsonb       NOT NULL,
    source        text        NOT NULL DEFAULT 'rss',
    first_seen_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (username, entry_key),
    CONSTRAINT member_diary_username_normalized CHECK (username = lower(username))
);

CREATE INDEX IF NOT EXISTS member_diary_recent_idx ON member_diary (username, logged_at DESC);

-- Reprise : les films déjà en cache (jusqu'à 50 par profil encore calculé avant la bride).
INSERT INTO member_diary (username, entry_key, logged_at, film, source)
SELECT c.username,
       (f->>'letterboxd_slug') || '|' || coalesce(f->>'logged_at_iso', ''),
       (f->>'logged_at_iso')::timestamptz,
       f,
       'cache'
FROM profile_cache c, jsonb_array_elements(c.films) AS f
WHERE c.films IS NOT NULL AND jsonb_typeof(c.films) = 'array' AND f->>'letterboxd_slug' IS NOT NULL
ON CONFLICT (username, entry_key) DO NOTHING;
