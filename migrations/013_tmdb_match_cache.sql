-- 013_tmdb_match_cache.sql
--
-- Wrapped 2026 (03/12/2026) : cache partagé du rattachement export Letterboxd -> TMDB.
-- Un film déjà retrouvé pour un profil n'est plus recherché pour les suivants.
--   key  : « titre|année » tels qu'écrits dans l'export Letterboxd.
--   meta : identifiant TMDB, durée, genres, pays, réalisateurs (et leur genre), affiche.
-- Seuls les films retrouvés avec certitude sont gardés (jamais les ambigus). Aucune donnée personnelle.

CREATE TABLE IF NOT EXISTS tmdb_match_cache (
  key        text        PRIMARY KEY,
  meta       jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
