"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { usePinned } from "../../lib/usePinned";
import { FilmSheet, Module, shortGenre, type FilmRef } from "./Module";

type Genre = { genre: string; count: number; films?: FilmRef[] };

// Les bulles sont calculées dans un cadre de 390 de large (viewBox) : elles suivent la largeur du module et n'en
// sortent jamais. Aire proportionnelle au nombre de films.
const W = 390;
const H = 440;

function pack(counts: number[]) {
  const area = counts.reduce((sum, count) => sum + count, 0) * Math.PI;
  const unit = Math.sqrt((0.64 * W * H) / area);
  const bubbles = counts.map((count, i) => {
    const r = Math.max(22, Math.min(128, unit * Math.sqrt(count)));
    // Départ en spirale, la plus grosse au centre : toujours le même dessin pour les mêmes films.
    return { x: W / 2 + Math.cos(i * 2.4) * 26 * Math.sqrt(i) * 1.6, y: H / 2 + Math.sin(i * 2.4) * 26 * Math.sqrt(i) * 1.6, r };
  });
  for (let step = 0; step < 900; step += 1) {
    for (let i = 0; i < bubbles.length; i += 1) {
      const a = bubbles[i];
      a.x += (W / 2 - a.x) * 0.002;
      a.y += (H / 2 - a.y) * 0.004;
      for (let j = 0; j < i; j += 1) {
        const b = bubbles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distance = Math.hypot(dx, dy) || 1;
        const overlap = a.r + b.r + 5 - distance;
        if (overlap <= 0) continue;
        a.x += ((dx / distance) * overlap) / 2;
        a.y += ((dy / distance) * overlap) / 2;
        b.x -= ((dx / distance) * overlap) / 2;
        b.y -= ((dy / distance) * overlap) / 2;
      }
      a.x = Math.max(a.r + 3, Math.min(W - a.r - 3, a.x));
    }
  }
  const top = Math.min(...bubbles.map((bubble) => bubble.y - bubble.r)) - 4;
  const height = Math.ceil(Math.max(...bubbles.map((bubble) => bubble.y + bubble.r)) - top) + 4;
  return { height, bubbles: bubbles.map((bubble) => ({ ...bubble, y: bubble.y - top })) };
}

export default function Constellation({ genres = [], filmsCount }: { genres?: Genre[]; filmsCount: number }) {
  const shown = useMemo(() => genres.filter((genre) => genre.count > 0).slice(0, 11), [genres]);
  const layout = useMemo(() => pack(shown.map((genre) => genre.count)), [shown]);
  const area = useRef<HTMLDivElement | null>(null);
  // Survol : aperçu. Clic : la bulle reste choisie le temps d'aller cliquer sur un film.
  const [pinned, setPinned] = usePinned(area);
  const [hovered, setHovered] = useState(0);
  if (shown.length === 0) return null;
  const pinnedIndex = shown.findIndex((genre) => genre.genre === pinned);
  const index = pinnedIndex >= 0 ? pinnedIndex : Math.min(hovered, shown.length - 1);
  const current = shown[index];

  function choose(i: number) {
    setHovered(i);
    setPinned(shown[i].genre);
  }

  return (
    <Module tone="g" label="La Constellation" track="constellation" innerRef={area}>
      <h2 className="h2m">La Constellation</h2>
      <p className="modSub">Les genres de tes {filmsCount} films, à la taille de leur place. Choisis une bulle pour voir ses films.</p>
      <svg className="genreSvg" viewBox={`0 0 ${W} ${layout.height}`} role="group" aria-label="Genres de tes films">
        {shown.map((genre, i) => {
          const { x, y, r } = layout.bubbles[i];
          const name = shortGenre(genre.genre);
          const size = Math.min(r * 0.46, (1.7 * r) / (name.length * 0.47));
          return (
            <g key={genre.genre} className="a-fall" style={{ "--d": `${0.1 + (shown.length - 1 - i) * 0.09}s` } as CSSProperties}>
              <g
                className={`bubble bubbleTone${i % 8}${i === index ? " bubbleOn" : ""}`}
                role="button"
                tabIndex={0}
                aria-pressed={i === index}
                aria-label={`${name}, ${genre.count} film${genre.count > 1 ? "s" : ""}`}
                onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(i)}
                onClick={() => choose(i)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  choose(i);
                }}
              >
                <circle cx={x} cy={y} r={r} />
                <text x={x} y={y} fontSize={size}>
                  {name}
                </text>
                <text x={x} y={y + size * 0.95} fontSize={size * 0.9}>
                  {genre.count}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      <FilmSheet key={current.genre} name={shortGenre(current.genre)} count={current.count} films={current.films ?? []} />
    </Module>
  );
}
