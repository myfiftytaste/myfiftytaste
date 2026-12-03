-- 014_wrapped_2026.sql
--
-- Wrapped 2026 (03/12/2026) : résumé calculé du wrapped, pour le revoir et le partager par un lien
-- 50films.fr/2026/<pseudo>-<code>, le code étant imprévisible (personne ne peut deviner ni écraser le wrapped d'un autre).
--   id   : « pseudo-code », clé du lien.
--   data : films de l'année (titre, année, date, note, revisionnage, données TMDB), compteurs, extrait (900 caractères
--          au plus) de la plus longue critique. Jamais le fichier d'export, ni les tags, ni les titres de la watchlist.
-- Effacé 90 jours après le dépôt (nettoyage à chaque nouvel enregistrement ; au-delà, le lien ne s'ouvre plus).

CREATE TABLE IF NOT EXISTS wrapped_2026 (
  id         text        PRIMARY KEY,
  data       jsonb       NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wrapped_2026_created_at ON wrapped_2026 (created_at);
