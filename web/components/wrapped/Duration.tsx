import type { CSSProperties } from "react";
import type { RuntimeStats } from "../../lib/fiftyStats";
import { Module } from "./Module";

// Durée moyenne : le chiffre, l'horloge, et une pellicule de 0 à 3 h qui se remplit image par image.
const FRAMES = 12;
const MAX = 180;
const W = 350;
const FRAME = W / FRAMES;

const hours = (minutes: number) => {
  const rounded = Math.round(minutes);
  return `${Math.floor(rounded / 60)}\u00a0h\u00a0${String(rounded % 60).padStart(2, "0")}`;
};

/** « 2h55 » (pipeline) -> « 2 h 55 », « 0h04 » -> « 4 minutes ». */
function spoken(label?: string | null) {
  const match = label?.match(/^(\d+)h(\d{2})$/);
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes < 60 ? `${minutes} minute${minutes > 1 ? "s" : ""}` : hours(minutes);
}

export default function Duration({
  average,
  stats,
  shortest,
  longest,
}: {
  average?: number | null;
  stats?: RuntimeStats | null;
  shortest?: string | null;
  longest?: string | null;
}) {
  if (typeof average !== "number" || !Number.isFinite(average)) {
    return (
      <Module tone="t" label="Durée moyenne">
        <h2 className="h2s">Durée moyenne</h2>
        <p className="lead">On n’a pas trouvé la durée de tes films.</p>
      </Module>
    );
  }
  const on = Math.min(average, MAX) / (MAX / FRAMES);
  const mark = stats ? Math.min(W, (W * stats.average) / MAX) : null;
  const short = spoken(shortest);
  const long = spoken(longest);
  const minutes = Math.round(average);
  return (
    <Module tone="t" label="Durée moyenne">
      <h2 className="h2s">Durée moyenne</h2>
      <div className="durTop">
        <p className="big durBig">{hours(average)}</p>
        <svg className="durClock" aria-hidden="true" viewBox="-60 -60 120 120">
          <circle r="56" fill="#14110f" />
          <circle r="49" fill="#fff6d8" />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x="-1.7" y="-45" width="3.4" height="8" rx="1" fill="#14110f" transform={`rotate(${i * 30})`} />
          ))}
          <g className="a-hand" style={{ transform: `rotate(${(minutes % 720) / 2}deg)` }}>
            <rect x="-2.8" y="-26" width="5.6" height="29" rx="2.8" fill="#14110f" />
          </g>
          <g className="a-hand" style={{ transform: `rotate(${(minutes % 60) * 6}deg)` }}>
            <rect x="-1.9" y="-39" width="3.8" height="42.5" rx="1.9" fill="#f2412c" />
          </g>
          <circle r="4.2" fill="#14110f" />
        </svg>
      </div>
      {short && long ? (
        <p className="lead">
          Le plus court dure {short}, le plus long {long}.
        </p>
      ) : null}
      <svg
        className="durStrip"
        role="img"
        aria-label={`${hours(average)} en moyenne${stats ? `, contre ${hours(stats.average)} pour les profils Fifty` : ""}`}
        viewBox="0 0 350 118"
      >
        <rect width="350" height="78" rx="3" className="fillStrip" />
        {Array.from({ length: FRAMES }, (_, i) => {
          const x = i * FRAME;
          const part = Math.max(0, Math.min(1, on - i));
          return (
            <g key={i}>
              {[5, 17].map((dx) => [3, 68].map((y) => <rect key={`${dx}-${y}`} x={x + dx} y={y} width="7" height="7" rx="1.5" className="fillBack" />))}
              <rect x={x + 2} y="14" width={FRAME - 4} height="50" rx="2" className="fillRest" />
              {part > 0 ? (
                <rect
                  x={x + 2}
                  y="14"
                  width={(FRAME - 4) * part}
                  height="50"
                  rx="2"
                  className="fillAccent a-frame"
                  style={{ "--d": `${0.2 + i * 0.11}s` } as CSSProperties}
                />
              ) : null}
            </g>
          );
        })}
        {mark !== null ? <rect x={mark - 1.5} y="-2" width="3" height="92" className="fillText" /> : null}
        <text x="0" y="100" className="svgNote">
          0 h
        </text>
        {mark !== null && stats ? (
          <text x={Math.max(100, Math.min(250, mark))} y="106" textAnchor="middle" className="svgNote">
            Moyenne Fifty, {hours(stats.average)}
          </text>
        ) : null}
        <text x="350" y="100" textAnchor="end" className="svgNote">
          3 h
        </text>
      </svg>
    </Module>
  );
}
