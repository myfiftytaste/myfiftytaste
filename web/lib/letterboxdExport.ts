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
