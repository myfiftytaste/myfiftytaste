// Lecture de l'export Letterboxd (ZIP officiel : Réglages > Data > Export your data), entièrement dans le navigateur.
// Pas de bibliothèque : le ZIP est lu via son répertoire central, les fichiers compressés via DecompressionStream
// (Safari 16.4+, Chrome 80+, Firefox 113+).

type Row = Record<string, string>;

/** Fichiers texte du ZIP, par chemin (ex. « diary.csv », « likes/films.csv »). */
export async function unzipText(buf: ArrayBuffer): Promise<Record<string, string>> {
  const view = new DataView(buf);
  let eocd = buf.byteLength - 22;
  while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("Ce fichier n'est pas un ZIP.");
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const files: Record<string, string> = {};
  const utf8 = new TextDecoder();
  for (let i = 0; i < count; i++) {
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const skip = nameLen + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = utf8.decode(new Uint8Array(buf, p + 46, nameLen));
    p += 46 + skip;
    if (!name.endsWith(".csv")) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const raw = new Uint8Array(buf, start, size);
    if (method === 0) files[name] = utf8.decode(raw);
    else if (method === 8) {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      files[name] = await new Response(stream).text();
    }
  }
  return files;
}

/** CSV avec guillemets et retours à la ligne dans les critiques. */
export function parseCsv(text: string): Row[] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows[rows.length - 1].push(cell); cell = ""; }
    else if (c === "\n") { rows[rows.length - 1].push(cell.replace(/\r$/, "")); cell = ""; rows.push([]); }
    else cell += c;
  }
  rows[rows.length - 1].push(cell);
  const [head, ...body] = rows;
  return body.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const top = (m: Map<string, number>) => Array.from(m).sort((a, b) => b[1] - a[1]);
const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

/** Chiffres de l'année à partir du journal (date de visionnage). */
export function yearStats(files: Record<string, string>, year: number) {
  const csv = (name: string) => (files[name] ? parseCsv(files[name]) : []);
  const y = String(year);
  const diary = csv("diary.csv").filter((r) => r["Watched Date"].startsWith(y));
  if (!diary.length) return null;
  diary.sort((a, b) => a["Watched Date"].localeCompare(b["Watched Date"]));

  const ratings = diary.map((r) => Number(r.Rating)).filter((n) => n > 0);
  const byRating = new Map<string, number>();
  const byMonth = new Map<string, number>();
  const byDay = new Map<string, number>();
  const byDate = new Map<string, number>();
  const tags = new Map<string, number>();
  for (const r of diary) {
    if (Number(r.Rating) > 0) bump(byRating, r.Rating);
    bump(byMonth, r["Watched Date"].slice(5, 7));
    bump(byDay, DAYS[new Date(r["Watched Date"] + "T12:00:00Z").getUTCDay()]);
    bump(byDate, r["Watched Date"]);
    for (const t of r.Tags.split(",").map((s) => s.trim()).filter(Boolean)) bump(tags, t);
  }
  // Plus longue série de jours consécutifs.
  const dates = Array.from(byDate.keys()).sort();
  let streak = 1, best = 1;
  for (let i = 1; i < dates.length; i++) {
    streak = Date.parse(dates[i]) - Date.parse(dates[i - 1]) === 86_400_000 ? streak + 1 : 1;
    best = Math.max(best, streak);
  }
  const reviews = csv("reviews.csv").filter((r) => r["Watched Date"].startsWith(y));
  const [busiestDate, busiestCount] = top(byDate)[0];

  return {
    username: csv("profile.csv")[0]?.Username ?? "",
    entries: diary.length,
    films: new Set(diary.map((r) => `${r.Name}|${r.Year}`)).size,
    rewatches: diary.filter((r) => r.Rewatch === "Yes").length,
    releasedThisYear: diary.filter((r) => r.Year === y).length,
    rated: ratings.length,
    average: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
    byRating: Array.from(byRating).sort((a, b) => Number(a[0]) - Number(b[0])),
    byMonth: Array.from(byMonth).sort(),
    byDay: top(byDay),
    activeDays: dates.length,
    bestStreak: best,
    busiest: { date: busiestDate, count: busiestCount },
    first: diary[0],
    last: diary[diary.length - 1],
    tags: top(tags),
    reviews: reviews.length,
    reviewWords: reviews.reduce((n, r) => n + (r.Review.match(/\S+/g)?.length ?? 0), 0),
    watchlistAdded: csv("watchlist.csv").filter((r) => r.Date.startsWith(y)).length,
    liked: csv("likes/films.csv").filter((r) => r.Date.startsWith(y)).length,
  };
}

export type YearStats = NonNullable<ReturnType<typeof yearStats>>;

/** Une séance du journal de l'export, envoyée à /api/wrapped-2026/journal (jamais le texte des critiques). */
export type JournalEntry = {
  n: string; y: number | null; d: string; w: string; r: number | null; rw: boolean;
  u: string; c: number; id: number | null; p: string | null;
};

// Même comptage que review_word_count (scripts/build_user_wrapped.py).
const WORD = new RegExp("[\\p{L}\\p{N}]+(?:['’][\\p{L}\\p{N}]+)?", "gu");
const reviewWords = (text: string) => text.match(WORD)?.length ?? 0;

/** Tout le journal de l'export (toutes années), avec l'id TMDB et l'affiche quand le wrapped les a trouvés. */
export function journalEntries(files: Record<string, string>, meta: Record<string, { id?: number; p?: string | null } | null>): JournalEntry[] {
  const words = new Map((files["reviews.csv"] ? parseCsv(files["reviews.csv"]) : []).map((r) => [r["Letterboxd URI"], reviewWords(r.Review ?? "")]));
  return parseCsv(files["diary.csv"] ?? "").map((r) => {
    const m = meta[`${r.Name}|${r.Year}`];
    return {
      n: r.Name, y: Number(r.Year) || null, d: r.Date, w: r["Watched Date"] || r.Date, r: Number(r.Rating) || null, rw: r.Rewatch === "Yes",
      u: r["Letterboxd URI"], c: words.get(r["Letterboxd URI"]) ?? 0, id: m?.id ?? null, p: m?.p ?? null,
    };
  }).filter(validEntry);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function validEntry(e: unknown): e is JournalEntry {
  const x = e as JournalEntry;
  return !!x && typeof x.n === "string" && x.n.length > 0 && x.n.length <= 200
    && (x.y === null || (Number.isInteger(x.y) && x.y > 1870 && x.y < 2100))
    && typeof x.d === "string" && DAY.test(x.d) && typeof x.w === "string" && DAY.test(x.w)
    && (x.r === null || (typeof x.r === "number" && x.r >= 0.5 && x.r <= 5 && Number.isInteger(x.r * 2)))
    && typeof x.rw === "boolean" && typeof x.u === "string" && /^https:\/\/boxd\.it\/[A-Za-z0-9]{1,20}$/.test(x.u)
    && Number.isInteger(x.c) && x.c >= 0 && x.c < 100_000
    && (x.id === null || (Number.isInteger(x.id) && x.id > 0)) && (x.p === null || (typeof x.p === "string" && /^\/[\w.-]{1,80}$/.test(x.p)));
}

/** Film du journal (member_diary.film), même forme que les entrées du RSS (scripts/build_user_wrapped.py, fetch_rss).
 * Slug synthétique : « tmdb-<id> » ou « lbx-<code boxd.it> » (lib/usePinned.ts, letterboxdFilmUrl), jamais deviné. */
export function diaryFilm(e: JournalEntry) {
  // Coupé dans une chaîne fixe : jamais plus de 5 étoiles, même si la note n'avait pas été validée (CodeQL).
  const stars = e.r ? " - " + "★★★★★".slice(0, Math.floor(e.r)) + (e.r % 1 ? "½" : "") : "";
  const at = `${e.d}T12:00:00+00:00`; // l'export n'a ni heure ni fuseau : midi UTC garde le bon jour partout
  return {
    source: "export",
    rss_title: `${e.n}${e.y ? `, ${e.y}` : ""}${stars}`, film_title: e.n, title: e.n, year: e.y,
    letterboxd_slug: e.id ? `tmdb-${e.id}` : `lbx-${e.u.slice("https://boxd.it/".length)}`, letterboxd_url: e.u,
    rss_tmdb_id: e.id ? String(e.id) : null, rss_poster_url: e.p ? `https://image.tmdb.org/t/p/w342${e.p}` : null,
    user_rating: e.r, watched_at: at, logged_at_iso: at, logged_hour: null, logged_minute: null,
    watched_date: e.w, rewatch: e.rw, has_review: e.c > 0, review_word_count: e.c,
  };
}
