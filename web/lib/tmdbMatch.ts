// Rapprochement export Letterboxd -> TMDB pour le wrapped 2026, côté serveur (clé TMDB jamais envoyée au navigateur).
// Port de scripts/measure_tmdb_matching.py (mesuré le 02/12/2026 : 202 films sur 206, 0 faux sur les 47 contrôlés),
// qui s'appuie sur tmdb_search_candidates / verify_tmdb_candidate de scripts/build_display_profile.py.

export type TmdbCandidate = {
  id: number;
  title?: string;
  original_title?: string;
  release_date?: string;
  vote_count?: number;
};

export type FilmMeta = {
  id: number;
  rt: number | null;
  g: string[];
  c: string[];
  dir: string[];
  gd: number[];
  p: string | null;
};

const API = "https://api.themoviedb.org/3";

// Comme normalize_for_match (Python) : minuscules, tout ce qui n'est pas a-z0-9 devient espace.
// shortcut: les lettres accentuées disparaissent (« Estômago » -> « est mago »), comme côté Python ; à corriger des deux côtés ensemble.
const forMatch = (s: string | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
// Comme norm() du script de mesure : accents retirés, tout collé.
export const compact = (s: string | undefined) =>
  (s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Équivalent de difflib.SequenceMatcher(None, a, b).ratio() (Ratcliff/Obershelp). */
export function similarity(a: string, b: string): number {
  if (!a.length && !b.length) return 1;
  const matched = (a0: number, a1: number, b0: number, b1: number): number => {
    let best = 0, bi = 0, bj = 0;
    const len: number[] = new Array(b1 - b0 + 1).fill(0);
    for (let i = a0; i < a1; i++) {
      for (let j = b1 - 1; j >= b0; j--) {
        const k = j - b0;
        len[k + 1] = a[i] === b[j] ? len[k] + 1 : 0;
        if (len[k + 1] > best) { best = len[k + 1]; bi = i - best + 1; bj = j - best + 1; }
      }
    }
    if (!best) return 0;
    return best + matched(a0, bi, b0, bj) + matched(bi + best, a1, bj + best, b1);
  };
  return (2 * matched(0, a.length, 0, b.length)) / (a.length + b.length);
}

const tmdbYear = (c: TmdbCandidate) => { const m = /^(\d{4})/.exec(c.release_date ?? ""); return m ? Number(m[1]) : null; };

function verify(c: TmdbCandidate, title: string, year: number) {
  const expected = forMatch(title);
  const scores = [c.title, c.original_title].map(forMatch).filter((t) => t && expected).map((t) => (t === expected ? 1 : similarity(expected, t)));
  const confidence = scores.length ? Math.max(...scores) : 0;
  const cy = tmdbYear(c);
  const delta = cy === null ? null : Math.abs(cy - year);
  return { ok: confidence >= 0.88 && delta !== null && delta <= 1, confidence, delta };
}

async function getJson(url: string, key: string) {
  // TMDB limite le débit (429) : plusieurs wrapped en même temps le déclenchent. Trois nouveaux essais espacés,
  // sinon le film manquerait sans bruit au wrapped.
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}api_key=${key}`, { cache: "no-store" });
    if (res.ok) return res.json();
    if (attempt >= 3 || (res.status !== 429 && res.status < 500)) throw new Error(`TMDB ${res.status}`);
    const wait = Math.min(Number(res.headers.get("retry-after")) || 0, 5) * 1000 || 600 * 2 ** attempt;
    await new Promise((resolve) => setTimeout(resolve, wait + Math.random() * 300));
  }
}

async function candidates(title: string, year: number, key: string): Promise<TmdbCandidate[]> {
  const q = encodeURIComponent(title);
  const urls = [`${API}/search/movie?query=${q}&year=${year}`, `${API}/search/movie?query=${q}&primary_release_year=${year}`, `${API}/search/movie?query=${q}`];
  // Les trois recherches partent ensemble ; l'ordre de fusion reste celui de Python.
  const pages = await Promise.all(urls.map((url) => getJson(url, key).then((d) => d.results ?? [], () => [])));
  const seen = new Set<number>(), merged: TmdbCandidate[] = [];
  for (const r of pages.flat()) if (!seen.has(r.id)) { seen.add(r.id); merged.push(r); }
  return merged;
}

/** Un seul candidat sûr, ou null (ambigu ou introuvable) : on ne devine jamais. */
export async function findTmdbId(title: string, year: number, key: string): Promise<number | null> {
  const cands = await candidates(title, year, key);
  const ok = cands.filter((c) => verify(c, title, year).ok);
  if (!ok.length) {
    // Titre court dans l'export, sous-titre chez TMDB (« Glass Onion » / « Glass Onion: A Knives Out Mystery »).
    const sub = cands.filter((c) => compact((c.title ?? "").split(":")[0]) === compact(title) && [0, 1].includes(verify(c, title, year).delta ?? -1));
    if (sub.length === 1 && (sub[0].vote_count ?? 0) >= 20) return sub[0].id;
    // Même titre exact, seul candidat, année décalée de 2 ou 3 ans (festival vs sortie).
    const same = cands.filter((c) => compact(c.title) === compact(title) || compact(c.original_title) === compact(title));
    const d = same.length === 1 ? verify(same[0], title, year).delta : null;
    return d !== null && d <= 3 ? same[0].id : null;
  }
  if (ok.length === 1) return ok[0].id;
  const exact = ok.filter((c) => { const v = verify(c, title, year); return v.delta === 0 && v.confidence === 1; });
  if (exact.length === 1) return exact[0].id;
  // Homonymes : seulement si un candidat écrase les autres en notoriété.
  const byVotes = [...ok].sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0));
  const top = byVotes[0].vote_count ?? 0, second = byVotes[1].vote_count ?? 0;
  return top >= 50 && top >= 10 * Math.max(second, 1) ? byVotes[0].id : null;
}

export async function filmMeta(id: number, key: string): Promise<FilmMeta> {
  const d = await getJson(`${API}/movie/${id}?append_to_response=credits`, key);
  const directors = (d.credits?.crew ?? []).filter((p: { job?: string }) => p.job === "Director");
  return {
    id,
    rt: d.runtime || null,
    g: (d.genres ?? []).map((g: { name: string }) => g.name),
    c: (d.production_countries ?? []).map((c: { iso_3166_1: string }) => c.iso_3166_1),
    dir: directors.map((p: { name: string }) => p.name),
    // Genre TMDB : 0 non renseigné, 1 femme, 2 homme, 3 non-binaire.
    gd: directors.map((p: { gender?: number }) => p.gender ?? 0),
    p: d.poster_path ?? null,
  };
}

/** Identifiants TMDB exacts du RSS Letterboxd (50 derniers films), clé « titre|année ». */
export async function rssTmdbIds(username: string): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  try {
    const res = await fetch(`https://letterboxd.com/${username}/rss/`, { cache: "no-store", signal: AbortSignal.timeout(4000) }); // raccourci : jamais plus de 4 s
    if (!res.ok) return ids;
    const xml = await res.text();
    const tag = (item: string, name: string) => new RegExp(`<${name}>([^<]*)</${name}>`).exec(item)?.[1];
    // &amp; en dernier, sinon « &amp;lt; » serait décodé deux fois.
    const unescape = (s: string) => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    for (const item of xml.split("<item>").slice(1)) {
      const title = tag(item, "letterboxd:filmTitle"), year = tag(item, "letterboxd:filmYear"), id = tag(item, "tmdb:movieId");
      if (title && year && id) ids.set(`${unescape(title)}|${year}`, Number(id));
    }
  } catch { /* le RSS n'est qu'un raccourci : la recherche prend le relais */ }
  return ids;
}

/** Exécute fn sur chaque élément, `limit` à la fois (TMDB tolère quelques dizaines de requêtes par seconde). */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}
