"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, postProfile } from "../lib/apiClient";
import { USERNAME_PATTERN } from "../lib/username";
import SiteHeader from "../components/SiteHeader";
import { rememberMyPseudo } from "../lib/myPseudo";

function cleanUsername(value: string) {
  return value.trim().replace(/^@+/, "").replace(/\s+/g, "");
}

const USERNAME_HINT = "Un pseudo Letterboxd contient entre 2 et 15 lettres, chiffres ou _, rien d'autre.";

// La salle : deux rangées de fauteuils, trois têtes devant l'écran et deux devant nous, aux couleurs Letterboxd.
function Spectator({ x, y, scale, tone }: { x: number; y: number; scale: number; tone: 1 | 2 | 3 }) {
  return (
    <g className={`spectator${tone}`} transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cy="-17" r="15" />
      <path d="M-24 24q0 -23 24 -23t24 23Z" />
    </g>
  );
}

function Seats() {
  const row = (count: number, x: number, step: number, y: number, width: number, height: number, radius: number, tone: string) =>
    Array.from({ length: count }, (_, i) => <rect key={i} className={tone} x={x + i * step} y={y} width={width} height={height} rx={radius} />);
  return (
    <div className="homeSeats" aria-hidden="true">
      <svg className="homeSeatsPhone" viewBox="0 0 390 262" preserveAspectRatio="xMidYMax slice">
        <rect className="homeFloor" x="-400" y="40" width="1200" height="222" />
        <Spectator x={58} y={64} scale={1.12} tone={1} />
        <Spectator x={196} y={60} scale={1.12} tone={2} />
        <Spectator x={334} y={64} scale={1.12} tone={3} />
        {row(7, -41, 69, 74, 62, 80, 14, "seatRow1")}
        <Spectator x={113} y={152} scale={1.4} tone={3} />
        <Spectator x={277} y={156} scale={1.4} tone={1} />
        {row(5, -7, 82, 164, 76, 110, 17, "seatRow2")}
      </svg>
      <svg className="homeSeatsDesk" viewBox="0 0 1280 300" preserveAspectRatio="xMidYMax slice">
        <rect className="homeFloor" x="0" y="60" width="1280" height="240" />
        <Spectator x={250} y={98} scale={1.5} tone={1} />
        <Spectator x={658} y={98} scale={1.5} tone={2} />
        <Spectator x={1066} y={98} scale={1.5} tone={3} />
        {row(14, -102, 102, 110, 92, 140, 22, "seatRow1")}
        <Spectator x={403} y={196} scale={1.7} tone={3} />
        <Spectator x={811} y={196} scale={1.7} tone={1} />
        {row(15, -148, 102, 212, 92, 140, 22, "seatRow2")}
      </svg>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedUsername = cleanUsername(username);
    if (!cleanedUsername || pending) return;

    // Validation immédiate, sans appel réseau : mêmes règles que côté
    // serveur (lib/username.ts, partagé), mais un aller-retour économisé
    // pour un format qu'on sait déjà invalide plutôt que d'attendre la
    // réponse 400 de POST /api/profile.
    if (!USERNAME_PATTERN.test(cleanedUsername)) {
      setError(USERNAME_HINT);
      return;
    }

    setPending(true);
    setError(null);

    rememberMyPseudo(cleanedUsername);
    try {
      const result = await postProfile(cleanedUsername);
      if (result.cached) {
        // Cache frais : /profile/{username} le retrouvera immédiatement via
        // GET /api/profile/{username}, sans jamais passer par l'écran de
        // chargement.
        router.push(`/profile/${encodeURIComponent(cleanedUsername)}`);
      } else {
        // Le job vient d'être créé (ou existait déjà) : on le transmet par
        // l'URL pour que la page de profil reprenne le polling directement,
        // sans re-poster.
        router.push(`/profile/${encodeURIComponent(cleanedUsername)}?job=${encodeURIComponent(result.job_id)}`);
      }
    } catch (err) {
      setPending(false);
      // Le 429 (rate limit) renvoie un message explicite et rassurant côté
      // route (web/lib/db.ts withinRateLimit) : on l'affiche tel quel plutôt
      // que de l'écraser par un message générique.
      setError(
        err instanceof ApiError ? err.message : "On a du mal à lancer la génération de ton profil. Réessaie dans un instant.",
      );
    }
  }

  return (
    <main className="homeShell">
      <SiteHeader />
      <section className="homePanel" aria-labelledby="home-title">
        <div className="homeCopy">
          <h1 id="home-title">Bonjour :)</h1>
          <p>Quel est ton nom&nbsp;?</p>
        </div>
        <form className="usernameForm" onSubmit={handleSubmit}>
          <label htmlFor="letterboxd-username">Ton pseudo Letterboxd</label>
          <div className="usernameField">
            <span aria-hidden="true">@</span>
            <input
              id="letterboxd-username"
              name="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="tanguytare"
              aria-describedby="username-hint"
              disabled={pending}
            />
            <button type="submit" aria-label="Voir le profil" disabled={!cleanUsername(username) || pending}>
              {pending ? "…" : "Voir"}
            </button>
          </div>
          <small id="username-hint">{error ??
              "Mets juste ton pseudo : pas besoin du «\u00a0@\u00a0» ni de majuscule\u00a0!"}</small>
          <small>Ton pseudo apparaîtra dans le Hall of Fame du mois. Tu peux t&apos;en retirer quand tu veux.</small>
        </form>
      </section>
      <Seats />
    </main>
  );
}
