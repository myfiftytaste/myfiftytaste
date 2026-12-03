import { NextRequest, NextResponse } from "next/server";
import community from "../../../data/megabank-community.json";
import { clientIp, getPool, RATE_LIMIT_MESSAGE, USERNAME_PATTERN, withinRateLimit } from "../../../lib/db";
import { compact, filmMeta, findTmdbId, mapLimit, rssTmdbIds, type FilmMeta } from "../../../lib/tmdbMatch";

// POST /api/wrapped-2026 : rattache à TMDB les films de l'export Letterboxd (titre + année) pour le wrapped 2026.
//   body  { username, films: [{ t, y }] }
//   → 200 { films: { "titre|année": { ...FilmMeta, avg, w } | null } }
// Rien n'est enregistré. Vercel : TMDB_API_KEY doit exister dans les variables du projet.
export const maxDuration = 60;

const MAX_FILMS = 500;
const COMMUNITY = community as unknown as Record<string, [number | null, number | null]>;

// Moyenne et vues Letterboxd (Megabank) : slug avec l'année, ou slug sans année pour un film de 2012 ou avant.
const communityFor = (t: string, y: number) => COMMUNITY[`${compact(t)}|${y}`] ?? (y <= 2012 ? COMMUNITY[`${compact(t)}|`] : undefined);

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
  if (!(await withinRateLimit(getPool(), `wrapped2026|${clientIp(request)}`))) {
    return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  }

  const rss = await rssTmdbIds(username);
  const result: Record<string, (FilmMeta & { avg: number | null; w: number | null }) | null> = {};
  await mapLimit(films as { t: string; y: number }[], 12, async ({ t, y }) => {
    try {
      const id = rss.get(`${t}|${y}`) ?? (await findTmdbId(t, y, key));
      const [avg, w] = communityFor(t, y) ?? [null, null];
      result[`${t}|${y}`] = id ? { ...(await filmMeta(id, key)), avg, w } : null;
    } catch {
      result[`${t}|${y}`] = null; // film non rattaché : l'écran concerné l'ignore
    }
  });
  return NextResponse.json({ films: result });
}
