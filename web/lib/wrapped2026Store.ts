// Enregistrement du wrapped 2026 (table wrapped_2026, migration 014) : 90 jours, lien à code imprévisible.
import { randomBytes } from "node:crypto";
import { getPool, USERNAME_PATTERN } from "./db";

export const KEEP_DAYS = 90;
export const ID_PATTERN = /^[a-z0-9_-]{1,40}-[a-z0-9]{10}$/;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strs = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, max).map((x) => x.slice(0, 120)) : []);

/** Ne garde que les champs attendus par le lecteur, bornés : rien d'autre n'entre en base. */
export function cleanWrapped(input: unknown) {
  const d = (input ?? {}) as Record<string, unknown>;
  const user = str(d.user, 40).toLowerCase();
  if (!USERNAME_PATTERN.test(user) || !Array.isArray(d.films) || !d.films.length || d.films.length > 600) return null;
  const l = (d.longest ?? {}) as Record<string, unknown>;
  return {
    user,
    year: 2026,
    films: d.films.map((raw) => {
      const f = (raw ?? {}) as Record<string, unknown>;
      return {
        t: str(f.t, 200), y: num(f.y), d: str(f.d, 10), r: num(f.r), rw: f.rw === true,
        rt: num(f.rt), g: strs(f.g, 12), c: strs(f.c, 12), dir: strs(f.dir, 8),
        gd: Array.isArray(f.gd) ? f.gd.slice(0, 8).map((x) => (typeof x === "number" ? x : 0)) : [],
        p: typeof f.p === "string" && /^\/[\w.-]+$/.test(f.p) ? f.p : null, avg: num(f.avg), w: num(f.w),
      };
    }),
    prev: num(d.prev) ?? 0, reviews: num(d.reviews) ?? 0, words: num(d.words) ?? 0,
    longest: { t: str(l.t, 200), w: num(l.w) ?? 0, y: str(l.y, 4), d: str(l.d, 10), r: num(l.r), txt: str(l.txt, 900) },
    watchlist: num(d.watchlist) ?? 0, watchlistTotal: num(d.watchlistTotal) ?? 0, liked: num(d.liked) ?? 0,
    ref: { hp: 1178 },
  };
}

export async function saveWrapped(data: NonNullable<ReturnType<typeof cleanWrapped>>): Promise<string> {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const id = `${data.user}-${Array.from(randomBytes(10), (b) => alphabet[b % alphabet.length]).join("")}`;
  const pool = getPool();
  await pool.query("INSERT INTO wrapped_2026 (id, data) VALUES ($1, $2)", [id, JSON.stringify(data)]);
  // Effacement au bout de 90 jours, fait au passage (pas de tâche planifiée à part).
  await pool.query(`DELETE FROM wrapped_2026 WHERE created_at < now() - interval '${KEEP_DAYS} days'`);
  return id;
}

export async function loadWrapped(id: string) {
  if (!ID_PATTERN.test(id)) return null;
  const { rows } = await getPool().query(
    `SELECT data FROM wrapped_2026 WHERE id = $1 AND created_at > now() - interval '${KEEP_DAYS} days'`, [id]);
  return rows[0]?.data ?? null;
}
