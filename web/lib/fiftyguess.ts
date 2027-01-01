// Serveur uniquement. Fiftyguess, le jeu de la semaine (lot 11, décisions du 28/10/2026).
// Le chrono est tenu ici (started_at en base) : le navigateur ne fait que l'afficher.
import { getPool } from "./db";
import { matchesTitle } from "./titleMatch";

export const REVEAL_SECONDS = 50;
export const CAP_SECONDS = 120; // partie arrêtée à 2:00 ; abandon = 2:00
const PENALTIES = [1, 3, 5]; // +1 s, +3 s, puis +5 s à chaque erreur

export type Mode = "compet" | "zen";

export type Round = {
  id: number;
  kind: "week" | "bonus";
  opens_on: string;
  closes_on: string;
  month: string;
  title_fr: string;
  title_orig: string;
  aliases: string[];
  year: number | null;
  director: string | null;
  letterboxd_slug: string | null;
  poster_url: string;
  focus_x: number;
  focus_y: number;
};

export type Play = {
  mode: Mode;
  started_at: Date;
  finished_at: Date | null;
  wrong: number;
  penalty: number;
  outcome: "found" | "giveup" | "time" | null;
  score: number | null;
};

/** Date du jour à Paris, au format AAAA-MM-JJ : les semaines commencent le lundi, heure française. */
export function parisToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(now);
}

const ROUND_COLUMNS = `id, kind, to_char(opens_on, 'YYYY-MM-DD') AS opens_on, to_char(closes_on, 'YYYY-MM-DD') AS closes_on,
  month, title_fr, title_orig, aliases, year, director, letterboxd_slug, poster_url, focus_x, focus_y`;

/** Affiche de la semaine et bonus éventuel ouverts aujourd'hui (validés seulement). */
export async function openRounds(today = parisToday()): Promise<Round[]> {
  const result = await getPool().query<Round>(
    // Seuls les films validés dans les coulisses s'ouvrent aux joueurs.
    `SELECT ${ROUND_COLUMNS} FROM game_round WHERE status = 'validated' AND opens_on <= $1 AND closes_on >= $1 ORDER BY kind DESC`,
    [today],
  );
  return result.rows.map((row) => ({ ...row, id: Number(row.id) }));
}

export async function getRound(id: number): Promise<Round | null> {
  const result = await getPool().query<Round>(`SELECT ${ROUND_COLUMNS} FROM game_round WHERE id = $1`, [id]);
  return result.rows[0] ? { ...result.rows[0], id: Number(result.rows[0].id) } : null;
}

export async function getPlay(roundId: number, username: string): Promise<Play | null> {
  const result = await getPool().query<Play>(
    "SELECT mode, started_at, finished_at, wrong, penalty, outcome, score FROM game_play WHERE round_id = $1 AND username = $2",
    [roundId, username],
  );
  return result.rows[0] ?? null;
}

export function elapsedSeconds(play: Play, now = new Date()): number {
  return (now.getTime() - new Date(play.started_at).getTime()) / 1000;
}

export function nextPenalty(wrong: number): number {
  return PENALTIES[Math.min(wrong, PENALTIES.length - 1)];
}

/** Titre français, original, anglais ou alias, à quelques fautes près (lib/titleMatch.ts). */
export function isRightAnswer(guess: string, round: Pick<Round, "title_fr" | "title_orig" | "aliases">): boolean {
  return matchesTitle(guess, [round.title_fr, round.title_orig, ...round.aliases]);
}

/** Classement de la semaine : parties compétitives terminées, du plus rapide au plus lent. */
export async function leaderboard(roundId: number, limit = 10) {
  const result = await getPool().query<{ username: string; score: number; outcome: string }>(
    `SELECT coalesce(c.display_username, p.username) AS username, p.score, p.outcome FROM game_play p
     LEFT JOIN profile_cache c ON c.username = p.username
     WHERE p.round_id = $1 AND p.mode = 'compet' AND p.outcome IS NOT NULL
     ORDER BY p.score ASC, p.finished_at ASC LIMIT $2`,
    [roundId, limit],
  );
  return result.rows;
}
