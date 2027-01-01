import type { CSSProperties } from "react";
import type { Card } from "../ProfileView";
import { fr2, Module } from "./Module";

// Sévérité (proposition A, 01/01/2027) : une rangée de cinéma. Letterboxd est assis au milieu, toi à gauche si tu
// notes plus bas, à droite si tu notes plus haut. Un siège = 0,2 étoile d'écart, quatre au plus de chaque côté ;
// même siège sous 0,05.
const seatX = (k: number) => 175 + k * 38.5;
const COUNTS = ["", "un siège", "deux sièges", "trois sièges", "quatre sièges"];

function seatFor(gap: number) {
  if (Math.abs(gap) < 0.05) return 0;
  return Math.sign(gap) * Math.max(1, Math.min(4, Math.round(Math.abs(gap) / 0.2)));
}

function parse(value: string | number | null | undefined) {
  const parsed = typeof value === "number" ? value : Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : null;
}

function Head({ x, className }: { x: number; className: string }) {
  return (
    <g className={className}>
      <circle cx={x} cy="72" r="13" />
      <path d={`M${x - 15} 104q0 -19 15 -19t15 19Z`} />
    </g>
  );
}

function Label({ x, name, value }: { x: number; name: string; value: number }) {
  return (
    <>
      <text x={x} y="20" className="svgNote">
        {name}
      </text>
      <text x={x} y="44" className="svgValue">
        {fr2(value)}
      </text>
    </>
  );
}

export default function Severity({ card, fallbackAverage }: { card?: Card | null; fallbackAverage?: number | null }) {
  const gap = parse(card?.value);
  // Profils générés avant l'ajout des deux moyennes : moyenne générale du profil.
  const you = parse(card?.user_average) ?? (gap !== null ? parse(fallbackAverage) : null);
  const community = parse(card?.community_average) ?? (you !== null && gap !== null ? you - gap : null);

  if (gap === null || you === null || community === null) {
    return (
      <Module tone="s" label="Sévérité">
        <h2 className="h2s">Sévérité</h2>
        <p className="lead">{card?.description ?? "On ne trouve pas assez de notes comparables pour calculer ton écart à la moyenne."}</p>
      </Module>
    );
  }

  const seat = seatFor(gap);
  const low = seatX(0);
  const mine = seatX(seat);
  const title = seat === 0 ? "Pile dedans" : seat < 0 ? "Sévère" : "Indulgent";
  const sentence =
    seat === 0
      ? "Tu es sur le même siège que la moyenne Letterboxd."
      : `Tu es à ${COUNTS[Math.abs(seat)]} à ${seat < 0 ? "gauche" : "droite"} de la moyenne Letterboxd.`;
  const compared = card?.compared_count;
  const rated = card?.rated_count;

  return (
    <Module tone="s" label="Sévérité">
      <div className={`sevTop${seat < 0 ? "" : " sevTopLong"}`}>
        <h2>{title}</h2>
        <p>{fr2(gap, true)}</p>
      </div>
      <p className="lead sevLead">{sentence}</p>
      <svg className="sevRow" role="img" aria-label={`Ta moyenne ${fr2(you)}, moyenne Letterboxd sur les mêmes films ${fr2(community)}`} viewBox="0 0 350 152">
        {seat < 0 ? (
          <>
            <Label x={Math.max(0, mine - 33)} name="Toi" value={you} />
            <Label x={low - 13} name="Letterboxd" value={community} />
          </>
        ) : (
          <>
            <Label x={low - 76} name="Letterboxd" value={community} />
            <Label x={seat === 0 ? low + 8 : mine - 5} name="Toi" value={you} />
          </>
        )}
        <Head x={low} className="sevThem" />
        {seat === 0 ? (
          <g style={{ clipPath: `inset(0 0 0 50%)`, transformBox: "fill-box" }}>
            <Head x={low} className="sevYou" />
          </g>
        ) : (
          <g className="a-walk" style={{ "--from": `${seat < 0 ? -(mine - seatX(-4) + 20) : seatX(4) - mine + 20}px`, "--d": ".2s" } as CSSProperties}>
            <Head x={mine} className="sevYou" />
          </g>
        )}
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <rect x={seatX(k) - 17} y="94" width="34" height="42" rx="8" className={k === 0 || k === seat ? "seatOn" : "seatOff"} />
            <rect x={seatX(k) - 19} y="128" width="38" height="11" rx="4" className="seatOn" />
          </g>
        ))}
        <path d={`M${low - 5} 150H${low + 5}L${low} 143Z`} className="fillText" />
      </svg>
      <p className="sevEnds">
        <span>← Sévère</span>
        <span>Indulgent →</span>
      </p>
      {compared && rated && rated > compared ? (
        <p className="small">
          Comparé sur {compared} de tes {rated} films notés, ceux dont on connaît la moyenne Letterboxd.
        </p>
      ) : null}
    </Module>
  );
}
