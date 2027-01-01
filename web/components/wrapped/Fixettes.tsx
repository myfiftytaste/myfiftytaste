"use client";

import { useState, type CSSProperties } from "react";
import { Module, Poster } from "./Module";

// « Les Fixettes » et « 7/50 ». Calculés par le worker (scripts/fixettes.py) ; absents des profils plus anciens.
type Film = { title?: string | null; poster?: string | null; url?: string | null };
// `year` et `directors` : depuis le 07/11/2026.
type FactsFilm = Film & { year?: number | null; directors?: string[] };
type Fixette = { name: string; photo?: string | null; count: number; average_rating?: number | null; films: Film[] } | null;

export type FixettesData = {
  director: Fixette;
  performer: Fixette;
  facts: { share: number | null; known: number; total: number; dots: ("y" | "n" | "u")[]; films?: FactsFilm[] };
};

/** Page Letterboxd d'une personne, d'après son nom sans accents. Un homonyme rare peut tomber à côté. */
function personUrl(role: "director" | "actor", name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `https://letterboxd.com/${role}/${slug}/`;
}

function Person({ role, label, person, delay }: { role: "director" | "actor"; label: string; person: Fixette; delay: number }) {
  if (!person) {
    return (
      <div className="fixette">
        <div className="fixPhoto fixNobody" aria-hidden="true">
          <svg viewBox="-30 -36 60 60">
            <circle cy="-15" r="13" />
            <path d="M-24 24q0 -22 24 -22t24 22Z" />
          </svg>
        </div>
        <p className="fixRole">{label}</p>
        <p>Pas de {label.toLowerCase()} en double.</p>
      </div>
    );
  }
  const rating =
    typeof person.average_rating === "number"
      ? `, note moyenne ${person.average_rating.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`
      : "";
  return (
    <div className="fixette a-rise" style={{ "--d": `${delay}s` } as CSSProperties}>
      <a className="fixPhoto" href={personUrl(role, person.name)} target="_blank" rel="noreferrer" aria-label={`${person.name} sur Letterboxd`}>
        {person.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`https://image.tmdb.org/t/p/h632${person.photo}`} alt="" loading="lazy" />
        ) : (
          <span aria-hidden="true">{person.name.charAt(0)}</span>
        )}
      </a>
      <p className="fixRole">{label}</p>
      <h3>
        <a href={personUrl(role, person.name)} target="_blank" rel="noreferrer">
          {person.name}
        </a>
      </h3>
      <p className="fixCount">
        {person.count} films{rating}
      </p>
      <div className="fixPosters">
        {person.films.slice(0, 3).map((film, index) =>
          film.url ? (
            <a key={index} href={film.url} target="_blank" rel="noreferrer" aria-label={film.title ?? undefined}>
              <Poster title={film.title} src={film.poster} index={index * 2 + 1} />
            </a>
          ) : (
            <Poster key={index} title={film.title} src={film.poster} index={index * 2 + 1} />
          ),
        )}
      </div>
    </div>
  );
}

const NAMES_SHOWN = 8;

export function Facts({ facts }: { facts: FixettesData["facts"] }) {
  const [all, setAll] = useState(false);
  if (facts.share === null) return null;
  const count = facts.dots.filter((dot) => dot === "y").length;
  const unknown = facts.total - facts.known;
  const films = facts.films ?? [];
  const shown = all ? films : films.slice(0, NAMES_SHOWN);
  const rest = films.length - NAMES_SHOWN;
  return (
    <Module tone="q" label={`${count} films sur ${facts.total}`} track="fixettes" className="modHalf">
      <p className="factsTop">
        <span>{count}</span>
        <span>/{facts.total}</span>
      </p>
      <p className="factsText">
        C’est le nombre de tes films qui ont été réalisés par au moins une femme ou une personne non binaire.
      </p>
      <svg
        className="factsCrowd"
        role="img"
        aria-label={`${count} films sur ${facts.total}${unknown ? `, ${unknown} inconnus` : ""}`}
        viewBox={`0 0 354 ${Math.ceil(facts.dots.length / 10) * 46 - 2}`}
      >
        {facts.dots.map((dot, i) => (
          <g key={i} transform={`translate(${19 + (i % 10) * 35} ${26 + Math.floor(i / 10) * 46}) scale(.62)`}>
            <g className={`crowd-${dot} a-pop`} style={{ "--d": `${dot === "y" ? 1.3 + i * 0.012 : 0.1 + i * 0.02}s` } as CSSProperties}>
              <circle cy="-17" r="15" />
              <path d="M-24 24q0 -23 24 -23t24 23Z" />
            </g>
          </g>
        ))}
      </svg>
      <p className="small">
        {unknown > 0
          ? `En contour : ${unknown} film${unknown > 1 ? "s" : ""} dont on ne connaît pas l’équipe. Calculé sur les ${facts.known} autres, d’après TMDB.`
          : `Calculé sur ${facts.known} films, d’après TMDB.`}
      </p>
      {films.length ? (
        <ul className="factsNames">
          {shown.map((film, index) => {
            const title = film.url ? (
              <a href={film.url} target="_blank" rel="noreferrer">
                {film.title}
              </a>
            ) : (
              film.title
            );
            return (
              <li key={index} className="a-rise" style={{ "--d": `${0.9 + Math.min(index, NAMES_SHOWN) * 0.08}s` } as CSSProperties}>
                {film.directors?.length ? <b>{film.directors.join(" et ")}</b> : null}
                <span>
                  {title}
                  {film.year ? `, ${film.year}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {rest > 0 ? (
        <button type="button" className="linkButton" onClick={() => setAll(!all)}>
          {all ? "Réduire" : rest === 1 ? "Voir l’autre" : `Voir les ${rest} autres`}
        </button>
      ) : null}
    </Module>
  );
}

export default function Fixettes({ data }: { data: FixettesData }) {
  return (
    <Module tone="f" label="Les Fixettes" track="fixettes" className="modHalf">
      <h2>Les Fixettes</h2>
      <p className="modSub">Certaines personnes ont les clés de ton cœur, on dirait.</p>
      <div className="fixettes">
        <Person role="director" label="Cinéaste" person={data.director} delay={0.15} />
        <Person role="actor" label="Interprète" person={data.performer} delay={0.35} />
      </div>
    </Module>
  );
}
