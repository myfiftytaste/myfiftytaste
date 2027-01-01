"use client";

import { useEffect, useState } from "react";
import { AMBIANCES, readAmbiance } from "../lib/ambiance";
import { selectDisplayBadges, type Badge } from "../lib/badgeSelection";
import { readMyPseudo } from "../lib/myPseudo";
import Pin from "./Pin";

const arrow = (
  <span className="diversRowChevron" aria-hidden="true">
    →
  </span>
);

/** Les pins portés, en petit, sur la ligne « Mes pins » de Divers. */
export function MyPinsPreview() {
  const [badges, setBadges] = useState<Badge[]>([]);
  useEffect(() => {
    const pseudo = readMyPseudo();
    if (!pseudo) return;
    fetch(`/api/badges/${encodeURIComponent(pseudo)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data: { badges: Badge[] }) => setBadges(data.badges))
      .catch(() => {});
  }, []);
  const { manual, earned } = selectDisplayBadges(badges);
  const worn = manual ? [manual, ...earned] : earned;
  if (!worn.length) return arrow;
  return (
    <span className="diversPins">
      {worn.map((badge) => (
        <Pin key={badge.id} badge={badge} />
      ))}
    </span>
  );
}

/** Nom du thème en cours ; lu après le premier rendu, le serveur ne connaît pas le cookie. */
export function ThemeName() {
  const [name, setName] = useState("");
  useEffect(() => setName(AMBIANCES.find((ambiance) => ambiance.id === readAmbiance())?.name ?? ""), []);
  return name ? <b className="diversTheme">{name}</b> : arrow;
}
