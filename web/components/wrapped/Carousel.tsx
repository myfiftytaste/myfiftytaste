"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Module, Poster } from "./Module";

type FilmHighlight = {
  title: string | null;
  rss_title: string | null;
  url: string | null;
  director?: string | null;
  poster_url?: string | null;
  poster_status?: string | null;
  value_label?: string | null;
};
type DirectorHighlight = { director: string; count: number; letterboxd_url?: string | null; films?: { title?: string | null }[] };
export type Highlights = {
  most_niche: FilmHighlight | null;
  most_mainstream: FilmHighlight | null;
  best_rated: FilmHighlight | null;
  worst_rated: FilmHighlight | null;
  longest: FilmHighlight | null;
  shortest: FilmHighlight | null;
  most_repeated_director: DirectorHighlight | null;
};
type Slide = { key: string; label: string; title: string; detail: string | null; href: string | null; poster: string | null };

const LABELS: [Exclude<keyof Highlights, "most_repeated_director">, string][] = [
  ["best_rated", "Le mieux noté"],
  ["most_mainstream", "Le plus mainstream"],
  ["longest", "Le plus long"],
  ["worst_rated", "Le moins bien noté"],
  ["most_niche", "Le plus niche"],
  ["shortest", "Le plus court"],
];

// Tambour de pellicule à 8 faces (45° chacune) : trois films se voient à la fois, jamais plus. Le nombre de films
// varie (4 à 7) : la face qui passe derrière reçoit le film suivant, on ne le voit donc pas changer.
const FACES = 8;
const modulo = (n: number, by: number) => ((n % by) + by) % by;

/** « 0h04 » -> « 4 min », « 2h55 » -> « 2 h 55 » ; le reste tel quel. */
function detail(label?: string | null) {
  const match = label?.match(/^(\d+)h(\d{2})$/);
  if (!match) return label ?? null;
  return match[1] === "0" ? `${Number(match[2])} min` : `${match[1]} h ${match[2]}`;
}

export default function Carousel({
  highlights,
  labels = {},
  withDirector,
}: {
  highlights: Highlights;
  labels?: Record<string, string>;
  /** Faux quand Les Fixettes sont là : elles présentent déjà le cinéaste récurrent. */
  withDirector: boolean;
}) {
  const slides = useMemo(() => {
    const items: Slide[] = [];
    // Un film sans donnée (note, vues) est absent plutôt que vide.
    for (const [key, label] of LABELS) {
      const film = highlights[key];
      if (!film) continue;
      items.push({
        key,
        label: labels[key] ?? label,
        title: film.title || film.rss_title || "Titre inconnu",
        detail: detail(film.value_label) ?? film.director ?? null,
        href: film.url,
        poster: film.poster_status === "verified" ? (film.poster_url ?? null) : null,
      });
    }
    const person = highlights.most_repeated_director;
    if (withDirector && person) {
      items.push({
        key: "most_repeated_director",
        label: "Cinéaste",
        title: person.director,
        detail: `${person.count} films`,
        href: person.letterboxd_url ?? null,
        poster: null,
      });
    }
    return items;
  }, [highlights, labels, withDirector]);

  const [step, setStep] = useState(0);
  const from = useRef<number | null>(null);
  const moved = useRef(false);
  if (slides.length === 0) return null;
  const current = slides[modulo(step, slides.length)];

  return (
    <Module tone="c" label="Le Carrousel" track="carrousel" className="modWide modCarousel">
      <div className="carHead">
        <h2>Le Carrousel</h2>
        <p className="modSub">
          Toi, en {slides.length} {withDirector && highlights.most_repeated_director ? "images" : "films"} clés.
        </p>
      </div>
      <div
        className="carStage"
        onPointerDown={(event) => {
          from.current = event.clientX;
          moved.current = false;
        }}
        onPointerMove={(event) => {
          if (from.current === null) return;
          const delta = event.clientX - from.current;
          if (Math.abs(delta) < 30) return;
          from.current = null;
          moved.current = true;
          setStep((value) => value + (delta < 0 ? 1 : -1));
        }}
        onPointerUp={() => (from.current = null)}
        onPointerCancel={() => (from.current = null)}
        onPointerLeave={() => (from.current = null)}
      >
        <div className="carTilt">
          <div className="carSpin a-spin">
            <div className="carDrum" style={{ transform: `rotateY(${-step * (360 / FACES)}deg)` }}>
              {Array.from({ length: FACES }, (_, face) => {
                let offset = modulo(face - step, FACES);
                if (offset > FACES / 2) offset -= FACES;
                const index = modulo(step + offset, slides.length);
                const slide = slides[index];
                const front = offset === 0;
                const poster = <Poster title={slide.title} src={slide.poster} index={index} eager />;
                return (
                  <div key={face} className="carFace" style={{ "--face": `${face * (360 / FACES)}deg` } as CSSProperties}>
                    <div className="carFront" aria-hidden={!front}>
                      <a
                        href={front && slide.href ? slide.href : undefined}
                        target="_blank"
                        rel="noreferrer"
                        tabIndex={-1}
                        draggable={false}
                        onClick={(event) => {
                          if (front && !moved.current) return;
                          event.preventDefault();
                          if (!moved.current && Math.abs(offset) === 1) setStep((value) => value + offset);
                        }}
                      >
                        {poster}
                      </a>
                    </div>
                    <div className="carBack" aria-hidden="true" />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="carCaption">
        <button type="button" className="carArrow" aria-label="Film précédent" onClick={() => setStep(step - 1)}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M15 5L8 12L15 19" />
          </svg>
        </button>
        <div aria-live="polite">
          <p className="carLabel">{current.label}</p>
          <p>
            {current.href ? (
              <a href={current.href} target="_blank" rel="noreferrer">
                <b>{current.title}</b>
              </a>
            ) : (
              <b>{current.title}</b>
            )}
            <br />
            {current.detail}
          </p>
        </div>
        <button type="button" className="carArrow" aria-label="Film suivant" onClick={() => setStep(step + 1)}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M9 5L16 12L9 19" />
          </svg>
        </button>
      </div>
    </Module>
  );
}
