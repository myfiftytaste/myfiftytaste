// Titres de FiftyGuess : ce qui compte comme « le même titre ». Partagé par la correction (serveur) et la saisie
// assistée (navigateur), pour que les deux pardonnent les mêmes écarts.

const ARTICLES = new Set(["the", "a", "an", "le", "la", "les", "l", "un", "une"]);

/** Sans accents, majuscules ni ponctuation ; « & », « and » et « et » se valent. */
export function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " et ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\band\b/g, "et")
    .trim();
}

function withoutArticle(text: string): string {
  const words = plain(text).split(" ");
  while (words.length > 1 && ARTICLES.has(words[0])) words.shift();
  return words.join(" ");
}

/** Nombre de fautes entre `typed` et `title` : lettre en trop, oubliée, changée, ou deux lettres inversées.
 * Avec `prefix`, seulement le début de `title` (on est en train de taper). */
function typos(typed: string, title: string, prefix = false): number {
  let before: number[] = [];
  let row = Array.from({ length: title.length + 1 }, (_, j) => j);
  for (let i = 1; i <= typed.length; i++) {
    const next = [i];
    for (let j = 1; j <= title.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (typed[i - 1] === title[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && typed[i - 1] === title[j - 2] && typed[i - 2] === title[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row;
    row = next;
  }
  return prefix ? Math.min(...row) : row[title.length];
}

const digits = (text: string) => (text.match(/\d+/g) ?? []).join(",");
const glued = (text: string) => text.replace(/ /g, "");

/** La réponse est-elle un de ces titres ? 1 à 3 fautes selon la longueur ; les numéros doivent être exacts
 * (« Toy Story 2 » n'est pas « Toy Story 3 »). */
export function matchesTitle(guess: string, titles: string[]): boolean {
  const typed = withoutArticle(guess);
  if (!typed) return false;
  return titles.some((title) => {
    const expected = withoutArticle(title);
    if (!expected) return false; // titre sans alphabet latin
    if (glued(typed) === glued(expected)) return true;
    if (digits(typed) !== digits(expected)) return false;
    const allowed = expected.length <= 4 ? 0 : expected.length <= 8 ? 1 : expected.length <= 15 ? 2 : 3;
    return typos(typed, expected) <= allowed;
  });
}

export type IndexedTitle = { title: string; text: string; glued: string; starts: string[]; first: number };

export function indexTitles(titles: string[]): IndexedTitle[] {
  return titles.flatMap((title) => {
    const text = plain(title);
    if (!text) return [];
    const words = text.split(" ");
    return [{ title, text, glued: glued(text), starts: words.map((_, i) => words.slice(i).join(" ")), first: words.length > 1 && ARTICLES.has(words[0]) ? 1 : 0 }];
  });
}

/** Titres proposés pendant la frappe : d'abord ceux qui commencent ainsi, puis un mot qui commence ainsi, puis
 * ceux qui le contiennent, et enfin, à partir de 4 lettres, ceux à une faute près (deux à partir de 9 lettres). */
export function suggestTitles(typed: string, index: IndexedTitle[], limit: number): string[] {
  const query = plain(typed);
  if (query.length < 2) return [];
  const stuck = glued(query);
  const allowed = query.length < 4 ? 0 : query.length < 9 ? 1 : 2;
  const found: { title: string; rank: number; length: number }[] = [];
  for (const item of index) {
    let rank = Infinity;
    if (item.text.startsWith(query) || withoutArticle(item.title).startsWith(query)) rank = 0;
    else if (item.starts.some((start) => start.startsWith(query))) rank = 1;
    else if (item.text.includes(query) || item.glued.startsWith(stuck)) rank = 2;
    else if (allowed) {
      const distance = Math.min(...item.starts.map((start, i) => typos(query, start, true) + (i > item.first ? 0.1 : 0)));
      if (distance < allowed + 1) rank = 2 + distance;
    }
    if (rank < Infinity) found.push({ title: item.title, rank, length: item.text.length });
  }
  // « parain » donne « Le Parrain » avant « Paranormal Activity » : à fautes égales, le titre le plus court.
  return found
    .sort((a, b) => a.rank - b.rank || a.length - b.length)
    .slice(0, limit)
    .map((item) => item.title);
}
