"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { genreFr } from "../../lib/labelsFr";
import { letterboxdFilmUrl } from "../../lib/usePinned";

// Briques communes des modules de Mon Wrapped (refonte du 01/01/2027).

/** Bloc en aplat. Ses animations partent quand il entre à l'écran, une seule fois par visite (CSS : .mod:not(.seen)). */
export function Module({
  tone,
  label,
  track,
  className = "",
  children,
  innerRef,
}: {
  /** Jeu de couleurs (app/da-themes.css). */
  tone: string;
  label: string;
  track?: string;
  className?: string;
  children: ReactNode;
  innerRef?: Ref<HTMLDivElement>;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setSeen(true);
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section ref={ref} className={`mod tone-${tone}${seen ? " seen" : ""} ${className}`} aria-label={label} data-track={track}>
      <div className="modIn" ref={innerRef}>
        {children}
      </div>
    </section>
  );
}

export type FilmRef = { title?: string | null; year?: number | string | null; slug?: string | null };

const SHOWN = 6;

/** Nom, nombre de films et liste des films de la bulle ou du pays choisi. */
export function FilmSheet({ name, count, films }: { name: string; count: number; films: FilmRef[] }) {
  // Repliée à chaque nouveau choix : le parent change la clé du composant.
  const [all, setAll] = useState(false);
  const titled = films.filter((film) => film.title);
  const shown = all ? titled : titled.slice(0, SHOWN);
  const rest = titled.length - SHOWN;
  return (
    <div className="sheet" aria-live="polite">
      <div className="sheetHead">
        <h3>{name}</h3>
        <span>
          {count} film{count > 1 ? "s" : ""}
        </span>
      </div>
      <p>
        {shown.map((film, index) => {
          const url = letterboxdFilmUrl(film.slug);
          return (
            <span key={`${film.slug ?? film.title}-${index}`}>
              {index ? " · " : null}
              {url ? (
                <a href={url} target="_blank" rel="noreferrer">
                  {film.title}
                </a>
              ) : (
                film.title
              )}
            </span>
          );
        })}
      </p>
      {rest > 0 ? (
        <button type="button" className="linkButton" onClick={() => setAll(!all)}>
          {all ? "Réduire" : rest === 1 ? "Voir l’autre" : `Voir les ${rest} autres`}
        </button>
      ) : null}
    </div>
  );
}

/** Affiche d'un film ; sans image, un aplat de couleur avec son titre. */
export function Poster({ title, src, index = 0, eager = false }: { title?: string | null; src?: string | null; index?: number; eager?: boolean }) {
  return (
    <span className={`poster posterTone${index % 6}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading={eager ? "eager" : "lazy"} draggable={false} />
      ) : (
        <>
          <svg aria-hidden="true" viewBox="0 0 100 150" preserveAspectRatio="none">
            {index % 3 === 0 ? <circle cx="70" cy="118" r="34" /> : index % 3 === 1 ? <path d="M0 150L50 84L100 150Z" /> : <path d="M0 150V96L100 150Z" />}
          </svg>
          <span>{title ?? "?"}</span>
        </>
      )}
    </span>
  );
}

export const shortGenre = (genre: string) => ({ "Science Fiction": "SF", Documentary: "Docu" })[genre] ?? genreFr(genre);

export const fr2 = (value: number, signed = false) =>
  new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: signed ? "exceptZero" : "auto" })
    .format(value)
    .replace("-", "−");
