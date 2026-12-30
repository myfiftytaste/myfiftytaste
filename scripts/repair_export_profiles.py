"""Réparation du 30/12/2026 : remet en file les profils calculés sans leurs vues Letterboxd.

Du 18 au 30/12/2026, les films venus de l'export n'étaient pas retrouvés dans la Megabank. Ce script :
- remet en file chaque profil qui contient des films de l'export, et ceux dont le dernier calcul a échoué
  (internal_error) dans les 30 jours ;
- laisse refaire l'instantané du Hall of Fame du mois en cours s'il a été pris sur un calcul touché ;
- protège les autres instantanés de ces mêmes personnes : ils sont justes, ce recalcul n'est pas une visite.

Lancé par .github/workflows/repair-export.yml, avant `python worker.py --drain`. Relançable sans risque.
Les logs sont publics : des nombres, jamais de pseudo.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from build_monthly_snapshot import current_month, current_week_start  # noqa: E402
from hall_of_fame_common import connect  # noqa: E402

EXPORT_PROFILES = """SELECT username FROM profile_cache c WHERE jsonb_typeof(c.films) = 'array' AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(c.films) f WHERE f->>'letterboxd_slug' ~ '^(tmdb|lbx)-')"""

# L'instantané est pris juste avant la ligne de generation_log du même calcul.
HIT = """EXISTS (SELECT 1 FROM generation_log g WHERE g.username = s.username AND g.film_slugs ~ '(^|[ ,])(tmdb|lbx)-'
    AND g.generated_at BETWEEN s.refreshed_at AND s.refreshed_at + interval '1 minute')"""


def repair(conn) -> tuple[int, int, int]:
    month, week = current_month(), current_week_start()
    with conn.transaction():
        redo = conn.execute(f"UPDATE monthly_snapshot s SET week_start = NULL WHERE s.month = %s AND {HIT}", (month,)).rowcount
        kept = conn.execute(
            f"UPDATE monthly_snapshot s SET week_start = %s WHERE s.month = %s AND s.week_start < %s "
            f"AND s.username IN ({EXPORT_PROFILES}) AND NOT {HIT}",
            (week, month, week),
        ).rowcount
        queued = conn.execute(
            f"""INSERT INTO job (username, display_username, status)
                SELECT username, display_username, 'queued' FROM profile_cache WHERE username IN ({EXPORT_PROFILES})
                UNION ALL
                SELECT username, display_username, 'queued' FROM (
                    SELECT DISTINCT ON (username) username, display_username, error_code FROM job
                    WHERE created_at > now() - interval '30 days' ORDER BY username, created_at DESC) last
                WHERE error_code = 'internal_error' AND username NOT IN ({EXPORT_PROFILES})
                ON CONFLICT (username) WHERE status IN ('queued', 'running') DO NOTHING"""
        ).rowcount
    return queued, redo, kept


if __name__ == "__main__":
    with connect() as connection:
        queued, redo, kept = repair(connection)
    print(f"{queued} profil(s) remis en file ; Hall of Fame : {redo} instantané(s) à refaire, {kept} gardé(s) tel(s) quel(s).")
