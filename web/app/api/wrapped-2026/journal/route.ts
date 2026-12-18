import { NextRequest, NextResponse } from "next/server";
import { clientIp, getPool, RATE_LIMIT_MESSAGE, USERNAME_PATTERN, withinRateLimit, WRAPPED_RATE_LIMIT } from "../../../../lib/db";
import { diaryFilm, validEntry, type JournalEntry } from "../../../../lib/letterboxdExport";
import { triggerWorkerDispatch } from "../../../../lib/workerDispatch";

// POST /api/wrapped-2026/journal : garde le journal de l'export Letterboxd déposé au guichet (table member_diary,
// migration 015), pour compléter le profil Fifty malgré le RSS limité à 10 entrées (17/12/2026).
//   body { username, entries: JournalEntry[] } → 204
// Jamais le texte des critiques (seulement leur nombre de mots), ni watchlist, listes, tags ou likes.
// Un nouveau dépôt complète le précédent sans rien effacer (un export déposé sous le pseudo d'un autre ne peut pas
// vider son journal) et met à jour les séances déjà connues (note changée). Le RSS l'emporte sur l'export : le worker supprime la même séance
// venue de l'export (worker.py, save_rss_entries) et n'utilise l'export qu'avant la plus ancienne entrée du RSS
// (scripts/build_user_wrapped.py, merge_with_history).
const MAX_ENTRIES = 6000;

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 3_000_000) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  let body;
  try { body = JSON.parse(raw); } catch { body = null; }
  const username = String(body?.username ?? "").toLowerCase();
  const entries = Array.isArray(body?.entries) ? (body.entries as unknown[]) : null;
  if (!USERNAME_PATTERN.test(username) || !entries || !entries.length || entries.length > MAX_ENTRIES || !entries.every(validEntry)) {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const pool = getPool();
  if (!(await withinRateLimit(pool, `wrapped2026journal|${clientIp(request)}`, WRAPPED_RATE_LIMIT))) {
    return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  }
  // Une entrée par séance de l'export (lien boxd.it), même si le fichier en répète une.
  const unique = Array.from(new Map((entries as JournalEntry[]).map((e) => [e.u, e])).values());
  try {
    await pool.query(
      `INSERT INTO member_diary (username, entry_key, logged_at, film, source)
       SELECT $1, k, d, f, 'export' FROM unnest($2::text[], $3::timestamptz[], $4::jsonb[]) AS t(k, d, f)
       ON CONFLICT (username, entry_key) DO UPDATE SET film = EXCLUDED.film, logged_at = EXCLUDED.logged_at`,
      [
        username,
        unique.map((e) => `export:${e.u.slice("https://boxd.it/".length)}`),
        unique.map((e) => `${e.d}T12:00:00Z`),
        unique.map((e) => JSON.stringify(diaryFilm(e))),
      ],
    );
    // Membre déjà sur Fifty : son profil est recalculé tout de suite avec ce journal (même file que /api/profile).
    const job = await pool.query(
      `INSERT INTO job (username, display_username, status)
       SELECT username, display_username, 'queued' FROM profile_cache WHERE username = $1
       ON CONFLICT (username) WHERE status IN ('queued', 'running') DO NOTHING
       RETURNING id`,
      [username],
    );
    if (job.rows[0]) await triggerWorkerDispatch();
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "Enregistrement impossible pour l'instant." }, { status: 503 });
  }
}
