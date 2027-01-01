"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { preconnect } from "react-dom";
import { ApiError, postProfile } from "../lib/apiClient";
import { rememberMyPseudo } from "../lib/myPseudo";
import { indexTitles, suggestTitles } from "../lib/titleMatch";
import { USERNAME_PATTERN } from "../lib/username";

// FiftyGuess, le jeu de la semaine : une affiche se dévoile par un cercle qui grandit pendant 50 secondes.
// Trois écrans (maquette A du 01/01/2027) : l'arrivée, la partie, le résultat avec le classement.
// Avec chrono (« compet » en base) ou sans (« zen »). Le chrono vit sur le serveur (/api/game) ; ici on ne
// fait que l'afficher.

type Answer = { title_fr: string; title_orig: string; year: number | null; director: string | null; slug: string | null };
type GameRound = {
  id: number;
  kind: "week" | "bonus";
  opens_on: string;
  month: string;
  play: { mode: "compet" | "zen"; elapsed: number | null; wrong: number; penalty: number; outcome: string | null; score: number | null } | null;
  poster: { url: string; focus_x: number; focus_y: number } | null;
  answer: Answer | null;
  leaderboard?: { username: string; score: number; outcome: string }[];
  wrongGuess?: boolean;
  added?: number;
};
type GameState = { username: string | null; rounds: GameRound[]; reveal: number; cap: number };
type Mode = "compet" | "zen";

const W = 400;
const H = 600;
const SUGGESTIONS = 5;

function clock(seconds: number) {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")},${Math.floor((s * 10) % 10)}`;
}

function Rules({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className="fgRules" aria-labelledby="fg-rules" onClose={onClose} onClick={(event) => event.target === ref.current && ref.current?.close()}>
      <h2 id="fg-rules">Comment on joue</h2>
      <ol>
        <li>L&apos;affiche s&apos;ouvre en 50 secondes. Au bout de 2 minutes, la partie s&apos;arrête.</li>
        <li>Tape le titre, autant d&apos;essais que tu veux. Une erreur ajoute du temps : 1 seconde, puis 3, puis 5.</li>
        <li>Une seule partie par affiche. Le chrono continue si tu quittes la page.</li>
        <li>Avec chrono, ton pseudo apparaît dans le classement de la semaine. Sans chrono, non.</li>
      </ol>
      <details>
        <summary>Je dois écrire le titre exact ?</summary>
        <p>
          Non. Le titre français, le titre original et le titre anglais sont acceptés, sans accents ni majuscules, et une ou
          deux fautes de frappe passent. Seuls les numéros doivent être justes : « Toy Story 2 » n&apos;est pas « Toy Story 3 ».
        </p>
      </details>
      <details>
        <summary>Le bonus du mois</summary>
        <p>Une affiche plus difficile, ouverte à tout le monde, du dernier vendredi du mois au dimanche soir.</p>
      </details>
      <details>
        <summary>Les pins</summary>
        <p>
          Il y en a deux : le meilleur temps moyen du mois, et la série de 4 semaines d&apos;affilée. Jouer sans chrono compte
          pour la série.
        </p>
      </details>
      <details>
        <summary>Comment les films sont-ils choisis ?</summary>
        <p>
          Parmi les films les plus connus en France, d&apos;après les visites de leur page Wikipédia, tous genres et toutes
          époques, avec si possible un film non anglophone par mois. Jamais deux fois le même cinéaste, jamais une suite. Les
          affiches viennent de TMDB, dans leur version sans texte.
        </p>
      </details>
      <button type="button" onClick={() => ref.current?.close()}>
        J&apos;ai compris
      </button>
    </dialog>
  );
}

/** Première visite : le pseudo se donne ici, et le wrapped se calcule pendant la partie. */
function PseudoForm({ onReady }: { onReady: (username: string) => Promise<void> }) {
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const username = value.trim().replace(/^@+/, "");
    if (!username || pending) return;
    if (!USERNAME_PATTERN.test(username)) {
      setError("Un pseudo Letterboxd contient entre 2 et 15 lettres, chiffres ou _, rien d'autre.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await postProfile(username);
      rememberMyPseudo(username);
      await onReady(username);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Le jeu n'a pas pu se lancer. Réessaie dans un instant.");
    }
    setPending(false);
  }

  return (
    <form className="fgPseudo usernameForm" onSubmit={submit}>
      <label htmlFor="fg-pseudo">Ton pseudo Letterboxd</label>
      <div className="usernameField">
        <span aria-hidden="true">@</span>
        <input
          id="fg-pseudo"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="tanguytare"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button type="submit" disabled={pending}>
          {pending ? "…" : "Jouer"}
        </button>
      </div>
      <small role={error ? "alert" : undefined}>
        {error ?? "Ton pseudo apparaîtra dans le classement de la semaine, et dans le Hall of Fame du mois quand tu ouvriras ton wrapped. Tu peux te retirer du Hall of Fame quand tu veux."}
      </small>
    </form>
  );
}

export default function Fiftyguess() {
  const [state, setState] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [selected, setSelected] = useState(0);
  const [titles, setTitles] = useState<string[]>([]);
  const [guess, setGuess] = useState("");
  const [cursor, setCursor] = useState(-1);
  const [flash, setFlash] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [now, setNow] = useState(0); // secondes de jeu affichées (horloge locale recalée sur le serveur)
  const [copied, setCopied] = useState(false);
  const [posterReady, setPosterReady] = useState(0); // redessine une fois l'image arrivée
  const [countdown, setCountdown] = useState<{ left: number; mode: Mode } | null>(null);
  const [newcomer, setNewcomer] = useState<string | null>(null); // pseudo donné ici : son wrapped l'attend
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const playRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef(0); // performance.now() correspondant à 0 s de jeu
  const busy = useRef(false);
  const fetchedAt = useRef(0); // performance.now() au moment où le serveur a donné les chronos

  // L'horloge locale se cale sur le serveur à chaque réponse.
  const load = useCallback(
    () =>
      fetch("/api/game")
        .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
        .then((data: GameState) => {
          fetchedAt.current = performance.now();
          setState(data);
          return data;
        })
        .catch(() => {
          setError("Le jeu n'a pas pu être chargé. Réessaie dans un instant.");
          return null;
        }),
    [],
  );

  const round = state?.rounds[selected] ?? null;
  const play = round?.play ?? null;
  const running = Boolean(play && !play.outcome);
  const compet = play?.mode === "compet";

  const apply = useCallback((next: GameRound) => {
    setState((current) => (current ? { ...current, rounds: current.rounds.map((r) => (r.id === next.id ? { ...r, ...next } : r)) } : current));
    if (next.play?.elapsed != null) originRef.current = performance.now() - next.play.elapsed * 1000;
  }, []);

  useEffect(() => {
    load();
    fetch("/api/game/titles")
      .then((response) => (response.ok ? response.json() : []))
      .then(setTitles)
      .catch(() => setTitles([]));
  }, [load]);

  // Partie en cours au chargement (ou en changeant d'affiche) : on recale l'horloge sur le serveur.
  const loaded = Boolean(state);
  useEffect(() => {
    const elapsed = state?.rounds[selected]?.play?.elapsed;
    if (elapsed != null) originRef.current = fetchedAt.current - elapsed * 1000;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement au chargement et au changement d'affiche
  }, [selected, loaded]);

  // L'affiche n'arrive qu'une fois la partie lancée.
  useEffect(() => {
    imageRef.current = null;
    if (!round?.poster) return;
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      setPosterReady((n) => n + 1);
    };
    image.src = round.poster.url;
  }, [round?.poster]);

  const draw = useCallback(
    (seconds: number) => {
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, H);
      const image = imageRef.current;
      if (!round?.poster || !image) return;
      const reveal = state?.reveal ?? 50;
      const p = Math.min(1, seconds / reveal);
      const fx = round.poster.focus_x * W;
      const fy = round.poster.focus_y * H;
      const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - fx, y - fy)));
      const radius = 16 + (far - 16) * Math.pow(p, 1.25);
      ctx.save();
      ctx.beginPath();
      ctx.arc(fx, fy, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(image, 0, 0, W, H);
      ctx.restore();
      if (p < 1) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(fx, fy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    // posterReady : redessiner quand l'image arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [round?.poster, state?.reveal, posterReady],
  );

  const send = useCallback(
    async (body: Record<string, unknown>) => {
      if (!round || busy.current) return null;
      busy.current = true;
      try {
        const response = await fetch("/api/game", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roundId: round.id, ...body }),
        });
        const data = await response.json();
        if (!response.ok) {
          setError(data.error ?? "Action impossible.");
          return null;
        }
        apply(data);
        if (data.play?.outcome) load(); // classement de la semaine à jour
        return data as GameRound;
      } finally {
        busy.current = false;
      }
    },
    [round, apply, load],
  );

  // Le décompte 3, 2, 1, puis la partie : le serveur ne lance le chrono qu'à ce moment-là.
  useEffect(() => {
    if (!countdown) return;
    const timer = setTimeout(async () => {
      if (countdown.left > 1) {
        setCountdown({ ...countdown, left: countdown.left - 1 });
        return;
      }
      await send({ action: "start", mode: countdown.mode });
      setCountdown(null);
    }, 800);
    return () => clearTimeout(timer);
  }, [countdown, send]);

  function start(mode: Mode) {
    setError(null);
    preconnect("https://image.tmdb.org");
    setCountdown({ left: 3, mode });
  }

  // Horloge : le cercle grandit avec le temps de jeu ; à 2:00 avec chrono, le serveur clôt la partie.
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const tick = () => {
      const seconds = (performance.now() - originRef.current) / 1000;
      setNow(seconds);
      draw(seconds);
      if (compet && seconds + (play?.penalty ?? 0) >= (state?.cap ?? 120)) {
        send({ action: "tick" });
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, compet, play?.penalty, state?.cap, draw, send]);

  // Début de partie : curseur dans la réponse, et hauteur visible suivie (le clavier du téléphone la réduit).
  useEffect(() => {
    const node = playRef.current;
    if (!running || !node) return;
    window.scrollTo(0, 0);
    inputRef.current?.focus({ preventScroll: true });
    const view = window.visualViewport;
    const measure = () => {
      node.style.setProperty("--view", `${Math.round(view?.height ?? window.innerHeight)}px`);
      // Le navigateur fait défiler vers la réponse en ouvrant le clavier : on revient au chrono, tout tient à l'écran.
      requestAnimationFrame(() => window.scrollTo(0, 0));
    };
    measure();
    view?.addEventListener("resize", measure);
    return () => view?.removeEventListener("resize", measure);
  }, [running]);

  const index = useMemo(() => indexTitles(titles), [titles]);
  const suggestions = useMemo(() => suggestTitles(guess, index, SUGGESTIONS), [guess, index]);

  async function submit(value: string) {
    if (value.trim().length < 2 || !running) return;
    const data = await send({ action: "guess", guess: value });
    if (!data) return;
    setGuess("");
    setCursor(-1);
    inputRef.current?.focus({ preventScroll: true });
    if (!data.wrongGuess) return;
    setShake(true);
    setFlash(data.added ? `Raté, +${data.added} s` : "Raté");
    setTimeout(() => setFlash(null), 1500);
  }

  if (!state || !round) {
    return <p className="fgError">{error ?? (state ? "Pas d'affiche cette semaine. Reviens lundi." : "Chargement…")}</p>;
  }

  const other = state.rounds.findIndex((r, i) => i !== selected && !r.play?.outcome);
  const otherLabel = state.rounds[other]?.kind === "bonus" ? "Jouer le bonus du mois" : "L'affiche de la semaine";
  const switchRound = () => {
    setGuess("");
    setCopied(false);
    setSelected(other);
    window.scrollTo(0, 0);
  };

  if (running) {
    return (
      <div className="fgPlaying" ref={playRef}>
        <h1 className="srOnly">Devine le film</h1>
        <div className="fgStage">
          <canvas ref={canvasRef} width={W} height={H} role="img" aria-label="Affiche qui se dévoile" />
        </div>
        <div className="fgClockRow">
          <span className="fgClock">{compet ? clock(now + (play?.penalty ?? 0)) : ""}</span>
          <span className="fgFlash" aria-live="polite">
            {flash}
          </span>
        </div>
        <form
          className={`fgAnswer${shake ? " isWrong" : ""}`}
          onAnimationEnd={() => setShake(false)}
          onSubmit={(event) => {
            event.preventDefault();
            submit(cursor >= 0 ? suggestions[cursor] : guess);
          }}
        >
          <input
            ref={inputRef}
            aria-label="Le titre du film"
            placeholder="Le titre du film"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            role="combobox"
            aria-expanded={suggestions.length > 0}
            aria-controls="fg-suggestions"
            value={guess}
            onChange={(event) => {
              setGuess(event.target.value);
              setCursor(-1);
            }}
            onKeyDown={(event) => {
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
              setCursor((c) => Math.max(-1, Math.min(suggestions.length - 1, c + (event.key === "ArrowDown" ? 1 : -1))));
              event.preventDefault();
            }}
          />
          <button type="submit">OK</button>
        </form>
        <ul id="fg-suggestions" className="fgSuggest" role="listbox" aria-label="Titres proposés">
          {suggestions.map((title, i) => (
            <li
              key={title}
              role="option"
              aria-selected={i === cursor}
              // Garde le clavier ouvert : sans ça, l'appui retire le curseur de la réponse.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => submit(title)}
            >
              {title}
            </li>
          ))}
        </ul>
        {error ? <p className="fgError">{error}</p> : null}
        <button type="button" className="linkButton fgQuit" onClick={() => send({ action: "giveup" })}>
          J&apos;abandonne
        </button>
      </div>
    );
  }

  if (play && round.answer) {
    const { answer } = round;
    const found = play.outcome === "found";
    const title = !found ? "Pas trouvé" : compet ? `Trouvé en ${clock(play.score ?? 0)}` : "Trouvé !";
    const share = `FiftyGuess, ${round.kind === "bonus" ? "bonus du mois" : "affiche de la semaine"}\n${
      !found ? "Pas trouvé cette fois" : compet ? `Trouvé en ${clock(play.score ?? 0)}${play.wrong ? ` (${play.wrong} erreur${play.wrong > 1 ? "s" : ""})` : ", du premier coup"}` : "Trouvé, sans chrono"
    }\n50films.fr/jeu`;
    const filmName = <b>{answer.title_fr}</b>;
    return (
      <div className="fgResult">
        <div className="fgFound">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={round.poster?.url} alt="" />
          <div>
            <h1>{title}</h1>
            <p>
              {answer.slug ? (
                <a href={`https://letterboxd.com/film/${answer.slug}/`} target="_blank" rel="noreferrer">
                  {filmName}
                </a>
              ) : (
                filmName
              )}
              {answer.title_orig !== answer.title_fr ? ` (${answer.title_orig})` : ""}
              {answer.year ? `, ${answer.year}` : ""}
              <br />
              {answer.director}
            </p>
          </div>
        </div>
        <div className="fgBoardBlock">
          {round.leaderboard?.length ? (
            <>
              <h2>{round.kind === "bonus" ? "Le bonus du mois" : "Cette semaine"}</h2>
              <ol className="fgBoard">
                {round.leaderboard.map((row, i) => (
                  <li key={row.username} className={row.username.toLowerCase() === state.username ? "isMe" : ""}>
                    <span>{i + 1}</span>
                    <span>{row.username}</span>
                    <span>{row.outcome === "found" ? clock(row.score) : "raté"}</span>
                  </li>
                ))}
              </ol>
            </>
          ) : null}
          <p className="fgNext">Prochaine affiche lundi.</p>
          {other >= 0 ? (
            <button type="button" className="fgBig" onClick={switchRound}>
              {otherLabel}
            </button>
          ) : null}
          {newcomer ? (
            <Link className={`fgBig fgLinkBig${other >= 0 ? " fgSecond" : ""}`} href={`/profile/${encodeURIComponent(newcomer)}`}>
              Voir mon wrapped
            </Link>
          ) : null}
          <button
            type="button"
            className={`fgBig${other >= 0 || newcomer ? " fgSecond" : ""}`}
            onClick={() => {
              // Menu de partage du téléphone ; sur ordinateur, le texte est copié.
              if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
                navigator.share({ text: share }).catch(() => {});
                return;
              }
              navigator.clipboard.writeText(share).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            {copied ? "Copié" : "Partager"}
          </button>
        </div>
      </div>
    );
  }

  const bonus = round.kind === "bonus";
  return (
    <div className="fgArrival">
      <h1>
        {bonus ? (
          "Le bonus du mois"
        ) : (
          <>
            Devine <br />
            le film
          </>
        )}
      </h1>
      <button type="button" className="fgHelp" aria-label="Les règles" onClick={() => setShowRules(true)}>
        ?
      </button>
      <p className="fgLead">
        {bonus
          ? "Même jeu, film plus difficile. Jusqu'à dimanche soir."
          : "Une affiche s'ouvre peu à peu. Trouve le film le plus vite possible."}
      </p>
      <div className="fgHidden" aria-hidden="true">
        <svg viewBox="0 0 140 140">
          <circle cx="70" cy="70" r="65" fill="none" stroke="#fff6d8" strokeWidth="9" />
          <text x="70" y="104" className="fgMark">
            ?
          </text>
        </svg>
      </div>
      <div className="fgPlayArea">
        {state.username ? (
          <button type="button" className="fgBig" onClick={() => start("compet")}>
            Jouer
          </button>
        ) : (
          <PseudoForm
            onReady={async (username) => {
              const data = await load();
              if (!data) return;
              setNewcomer(username);
              // Déjà joué ailleurs avec ce pseudo : la partie ou son résultat s'affiche tout seul.
              if (!data.rounds[selected]?.play) start("compet");
            }}
          />
        )}
        {error ? <p className="fgError">{error}</p> : null}
      </div>
      <div className="fgMore">
        {state.username ? (
          <button type="button" className="linkButton" onClick={() => start("zen")}>
            Jouer sans chrono
          </button>
        ) : null}
        {state.username && other >= 0 ? (
          <button type="button" className="linkButton" onClick={switchRound}>
            {otherLabel}
          </button>
        ) : null}
      </div>
      {showRules ? <Rules onClose={() => setShowRules(false)} /> : null}
      {countdown ? (
        <div className="fgCountdown" role="status">
          <svg viewBox="-100 -100 200 200" role="img" aria-label={`Départ dans ${countdown.left}`}>
            <circle r="96" fill="#fff6d8" />
            <circle r="84" fill="none" stroke="#211d1a" strokeWidth="8" />
            <path d="M-96 0H96M0 -96V96" stroke="#211d1a" strokeWidth="2" />
            <text y="44">{countdown.left}</text>
          </svg>
        </div>
      ) : null}
    </div>
  );
}
