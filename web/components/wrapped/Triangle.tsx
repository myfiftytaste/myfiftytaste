"use client";

import { useState, type CSSProperties } from "react";
import { radarBackCopy, radarBackCopyRecalibrated, type AxisId } from "./triangleCopy";
import { Module } from "./Module";

type Score = { value_5?: number; label?: string; median_views?: number | null; comparison?: string | null };
type Editorial = { title?: string; one_line?: string; one_liner?: string; cran?: number };

const AXES: { id: AxisId; name: string; x: number; y: number; anchor: "start" | "middle" }[] = [
  { id: "mainstreamness", name: "Mainstream", x: 190, y: 18, anchor: "start" },
  { id: "reviewness", name: "Reviews", x: 290, y: 206, anchor: "middle" },
  { id: "oldness", name: "Époque", x: 62, y: 206, anchor: "middle" },
];
// Ordre de lecture des trois lignes sous le triangle.
const ROWS: AxisId[] = ["mainstreamness", "oldness", "reviewness"];

const point = (index: number, value: number) => {
  const angle = (index * 2 * Math.PI) / 3;
  return [175 + value * 22 * Math.sin(angle), 128 - value * 22 * Math.cos(angle)] as const;
};
const shape = (values: number[]) => `M${values.map((value, i) => point(i, value).map((n) => n.toFixed(1)).join(" ")).join("L")}Z`;

export default function Triangle({
  scores,
  editorial,
}: {
  scores?: Partial<Record<AxisId, Score>>;
  editorial?: { title?: string; subtitle?: string; axes?: Record<string, Editorial> };
}) {
  const [open, setOpen] = useState<AxisId | null>(null);
  const values = AXES.map(({ id }) => {
    const value = scores?.[id]?.value_5;
    return typeof value === "number" && Number.isFinite(value) ? Math.max(1, Math.min(5, value)) : null;
  });
  const ready = values.every((value) => value !== null);
  const known = values.map((value) => value ?? 0);

  return (
    <Module tone="tr" label="Le Triangle">
      <h2>Le Triangle</h2>
      {ready ? (
        <>
          <p className="modSub">Trois axes, trois archétypes : voyons ton rapport récent aux films.</p>
          <svg
            className="triSvg"
            role="img"
            aria-label={AXES.map((axis, i) => `${axis.name} ${known[i]} sur 5`).join(", ")}
            viewBox="20 0 310 214"
          >
            {[1, 2, 3, 4, 5].map((step) => (
              <path key={step} d={shape([step, step, step])} className="triGrid" />
            ))}
            <g className="a-zoom" style={{ transformOrigin: "175px 128px" }}>
              <path d={shape(known)} className="fillAccent" />
            </g>
            {known.map((value, i) => {
              const [x, y] = point(i, value);
              return <circle key={i} cx={x} cy={y} r="8" className="fillRest a-pop" style={{ "--d": `${0.8 + i * 0.12}s` } as CSSProperties} />;
            })}
            {AXES.map((axis) => (
              <text key={axis.id} x={axis.x} y={axis.y} textAnchor={axis.anchor} className="svgName">
                {axis.name}
              </text>
            ))}
          </svg>
          <div className="triRows">
            {ROWS.map((id, i) => {
              const axis = AXES.findIndex((item) => item.id === id);
              const score = scores?.[id];
              const copy = editorial?.axes?.[id];
              const method = (scores?.mainstreamness?.median_views ? radarBackCopyRecalibrated[id] : undefined) ?? radarBackCopy[id];
              const line = copy?.one_line || copy?.one_liner;
              return (
                <div key={id} className="triRow a-rise" style={{ "--d": `${0.5 + i * 0.15}s` } as CSSProperties}>
                  <h3>{copy?.title || score?.label || AXES[axis].name}</h3>
                  {line ? <p>{line}</p> : null}
                  <button type="button" className="linkButton" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
                    {AXES[axis].name}, {copy?.cran ?? known[axis]} sur 5
                  </button>
                  {open === id ? (
                    <div className="triMethod">
                      {score?.comparison ? <p>{score.comparison}.</p> : null}
                      <p>{method.intro}</p>
                      <ul>
                        {method.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p className="lead">Pas assez de données pour tracer ton triangle.</p>
      )}
    </Module>
  );
}
