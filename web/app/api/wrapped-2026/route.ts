import { NextRequest, NextResponse } from "next/server";
import community from "../../../data/megabank-community.json";
import { clientIp, getPool, RATE_LIMIT_MESSAGE, USERNAME_PATTERN, withinRateLimit, WRAPPED_RATE_LIMIT } from "../../../lib/db";
import { compact, filmMeta, findTmdbId, mapLimit, rssTmdbIds, type FilmMeta } from "../../../lib/tmdbMatch";

// POST /api/wrapped-2026 : rattache à TMDB les films de l'export Letterboxd (titre + année) pour le wrapped 2026.
//   body  { username, films: [{ t, y }] }   (les films à montrer en premier, comme les affiches du guichet, en tête)
//   → flux NDJSON : { total }, puis une ligne par film { k: "titre|année", m: { ...FilmMeta, avg, w } | null }
// Rien de personnel n'est enregistré ; seuls les rattachements sûrs vont dans le cache partagé tmdb_match_cache.
// Vercel : TMDB_API_KEY doit exister dans les variables du projet.
export const maxDuration = 60;

const MAX_FILMS = 500;
const COMMUNITY = community as unknown as Record<string, [number | null, number | null]>;

// Moyenne et vues Letterboxd (Megabank) : slug avec l'année, ou slug sans année pour un film de 2012 ou avant.
const communityFor = (t: string, y: number) => COMMUNITY[`${compact(t)}|${y}`] ?? (y <= 2012 ? COMMUNITY[`${compact(t)}|`] : undefined);

// Le cache est un raccourci : si la table manque encore (migration 013), tout est simplement recherché.
async function readCache(keys: string[]): Promise<Map<string, FilmMeta>> {
  try {
    const { rows } = await getPool().query("SELECT key, meta FROM tmdb_match_cache WHERE key = ANY($1)", [keys]);
    return new Map(rows.map((r: { key: string; meta: FilmMeta }) => [r.key, r.meta]));
  } catch {
    return new Map();
  }
}

async function writeCache(entries: [string, FilmMeta][]) {
  if (!entries.length) return;
  try {
    await getPool().query(
      `INSERT INTO tmdb_match_cache (key, meta) SELECT * FROM unnest($1::text[], $2::jsonb[])
       ON CONFLICT (key) DO UPDATE SET meta = EXCLUDED.meta, updated_at = now()`,
      [entries.map(([k]) => k), entries.map(([, m]) => JSON.stringify(m))],
    );
  } catch { /* cache facultatif */ }
}

export async function POST(request: NextRequest) {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) return NextResponse.json({ error: "Service indisponible." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const username = String(body?.username ?? "").toLowerCase();
  const films = Array.isArray(body?.films) ? body.films : null;
  if (!USERNAME_PATTERN.test(username) || !films || films.length > MAX_FILMS
    || !films.every((f: { t?: unknown; y?: unknown }) => typeof f?.t === "string" && f.t.length <= 200 && Number.isInteger(f.y) && (f.y as number) > 1870 && (f.y as number) < 2100)) {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  if (!(await withinRateLimit(getPool(), `wrapped2026|${clientIp(request)}`, WRAPPED_RATE_LIMIT))) {
    return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  }

  const list = films as { t: string; y: number }[];
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: object) => controller.enqueue(encoder.encode(JSON.stringify(line) + "\n"));
      send({ total: list.length });
      const [cached, rss] = await Promise.all([readCache(list.map(({ t, y }) => `${t}|${y}`)), rssTmdbIds(username)]);
      const fresh: [string, FilmMeta][] = [];
      await mapLimit(list, 12, async ({ t, y }) => {
        const k = `${t}|${y}`;
        let meta: FilmMeta | null = cached.get(k) ?? null;
        try {
          if (!meta) {
            const id = rss.get(k) ?? (await findTmdbId(t, y, key));
            meta = id ? await filmMeta(id, key) : null;
            if (meta) fresh.push([k, meta]);
          }
        } catch {
          meta = null; // film non rattaché : l'écran concerné l'ignore
        }
        const [avg, w] = communityFor(t, y) ?? [null, null];
        send({ k, m: meta && { ...meta, avg, w } });
      });
      await writeCache(fresh);
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
