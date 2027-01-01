"use client";

import { useEffect, useState } from "react";
import { AMBIANCES, applyAmbiance, DEFAULT_AMBIANCE, readAmbiance, type AmbianceId } from "../lib/ambiance";

// Choix du thème : appliqué tout de suite, sans recharger, et retenu sur cet appareil.
export default function AmbiancePicker() {
  const [current, setCurrent] = useState<AmbianceId>(DEFAULT_AMBIANCE);
  useEffect(() => setCurrent(readAmbiance()), []);

  return (
    <div className="themeList" role="radiogroup" aria-label="Thème">
      {AMBIANCES.map((ambiance) => {
        const checked = ambiance.id === current;
        return (
          <button
            key={ambiance.id}
            type="button"
            role="radio"
            aria-checked={checked}
            className="themeCard"
            onClick={() => {
              applyAmbiance(ambiance.id);
              setCurrent(ambiance.id);
            }}
          >
            <span className="themeCardName" style={{ background: ambiance.head[0], color: ambiance.head[1] }}>
              {ambiance.name}
            </span>
            <span className="themeCardColors" aria-hidden="true">
              {ambiance.colors.map((color) => (
                <span key={color} style={{ background: color }} />
              ))}
            </span>
            <span className="themeCardText">
              <span>{ambiance.sub}</span>
              <b>{checked ? "Choisi" : ""}</b>
            </span>
          </button>
        );
      })}
    </div>
  );
}
