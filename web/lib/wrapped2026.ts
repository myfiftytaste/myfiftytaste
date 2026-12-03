// Données du wrapped 2026 à partir de l'export Letterboxd (lu dans le navigateur) et du rattachement TMDB (route serveur).
// Même forme que l'aperçu validé le 02/12/2026 (public/wrapped-2026/player.html, objet D).
import { parseCsv } from "./letterboxdExport";

export const YEAR = 2026;
// Marathon Harry Potter complet : 8 films, 1 178 min (durées de la Megabank).
const HARRY_POTTER_MINUTES = 1178;

type Row = Record<string, string>;
type Meta = { rt: number | null; g: string[]; c: string[]; dir: string[]; gd: number[]; p: string | null; avg: number | null; w: number | null };

export function exportSummary(files: Record<string, string>) {
  const csv = (name: string): Row[] => (files[name] ? parseCsv(files[name]) : []);
  const y = String(YEAR);
  const all = csv("diary.csv");
  const diary = all.filter((r) => r["Watched Date"]?.startsWith(y))
    .sort((a, b) => a["Watched Date"].localeCompare(b["Watched Date"]) || a.Date.localeCompare(b.Date));
  const reviews = csv("reviews.csv").filter((r) => r["Watched Date"]?.startsWith(y));
  const words = (r: Row) => r.Review?.match(/\S+/g)?.length ?? 0;
  const longest = reviews.reduce<Row | null>((best, r) => (!best || words(r) > words(best) ? r : best), null);
  const watchlist = csv("watchlist.csv");
  return {
    username: csv("profile.csv")[0]?.Username ?? "",
    diary,
    prev: all.filter((r) => r["Watched Date"]?.startsWith(String(YEAR - 1))).length,
    reviews: reviews.length,
    words: reviews.reduce((n, r) => n + words(r), 0),
    longest: longest && { t: longest.Name, w: words(longest), y: longest.Year, d: longest["Watched Date"], r: Number(longest.Rating) || null, txt: (longest.Review ?? "").slice(0, 900) },
    watchlist: watchlist.filter((r) => r.Date?.startsWith(y)).length,
    watchlistTotal: watchlist.length,
    liked: csv("likes/films.csv").filter((r) => r.Date?.startsWith(y)).length,
  };
}

export type ExportSummary = ReturnType<typeof exportSummary>;

/** Films distincts à rattacher à TMDB (titre + année, comme dans l'export). */
export const filmsToMatch = (s: ExportSummary) =>
  Array.from(new Map(s.diary.filter((r) => Number(r.Year)).map((r) => [`${r.Name}|${r.Year}`, { t: r.Name, y: Number(r.Year) }])).values());

/** Les trois films les mieux notés parmi les 40 dernières séances (affiches du guichet), clé « titre|année ». */
export function topRecent(s: ExportSummary): string[] {
  const recent = s.diary.slice(-40).filter((r) => Number(r.Rating) && Number(r.Year)).reverse();
  const best = [...recent].sort((a, b) => Number(b.Rating) - Number(a.Rating)); // tri stable : à note égale, le plus récent d'abord
  return Array.from(new Set(best.map((r) => `${r.Name}|${r.Year}`))).slice(0, 3);
}

/** Objet D attendu par le lecteur de stories. */
export function wrappedData(s: ExportSummary, meta: Record<string, Meta | null>) {
  const none: Meta = { rt: null, g: [], c: [], dir: [], gd: [], p: null, avg: null, w: null };
  const films = s.diary.map((r) => {
    const m = meta[`${r.Name}|${r.Year}`] ?? none;
    return {
      t: r.Name, y: Number(r.Year) || null, d: r["Watched Date"], r: Number(r.Rating) || null, rw: r.Rewatch === "Yes",
      tags: (r.Tags ?? "").split(",").map((x) => x.trim()).filter(Boolean),
      rt: m.rt, g: m.g, c: m.c, dir: m.dir, gd: m.gd, p: m.p, avg: m.avg, w: m.w,
    };
  });
  return {
    user: s.username, year: YEAR, films, prev: s.prev, reviews: s.reviews, words: s.words,
    longest: s.longest ?? { t: "", w: 0, y: "", d: "", r: null, txt: "" },
    watchlist: s.watchlist, watchlistTotal: s.watchlistTotal, liked: s.liked, ref: { hp: HARRY_POTTER_MINUTES },
  };
}
