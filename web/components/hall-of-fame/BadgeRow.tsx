"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { Badge } from "../../lib/badgeSelection";
import { pinName, pinSeason, pinText } from "../../lib/pins";
import Pin from "../Pin";

// Pins portés par un profil : en-tête du wrapped, encadrés du Hall of Fame, « Mes pins ».
// Le détail s'affiche au survol (ordinateur) ou à l'appui (téléphone).
export default function BadgeRow({
  manual,
  earned,
  more = null,
}: {
  manual: Badge | null;
  earned: Badge[];
  /** Ce qui suit les pins (« +4 pins »). */
  more?: ReactNode;
}) {
  const badges = manual ? [manual, ...earned] : earned;
  const [openId, setOpenId] = useState<number | null>(null);
  const openIndex = badges.findIndex((badge) => badge.id === openId);
  const open = badges[openIndex];
  if (badges.length === 0) return null;

  return (
    <div
      className="pinRow"
      style={{ "--pin-i": openIndex } as CSSProperties}
      onMouseLeave={() => setOpenId(null)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpenId(null)}
    >
      {badges.map((badge, index) => (
        <button
          key={badge.id}
          type="button"
          className="pinButton"
          style={{ "--n": index } as CSSProperties}
          aria-label={pinName(badge)}
          aria-expanded={badge.id === openId}
          onPointerEnter={(event) => event.pointerType === "mouse" && setOpenId(badge.id)}
          onClick={(event) => setOpenId((current) => (current === badge.id && (event.nativeEvent as PointerEvent).pointerType !== "mouse" ? null : badge.id))}
        >
          <Pin badge={badge} />
        </button>
      ))}
      {more}
      {open ? (
        <div className="pinBubble" role="status">
          <b>{pinName(open)}</b>
          <span>{[pinSeason(open), pinText(open)].filter(Boolean).join(". ").replace(/\.?$/, ".")}</span>
        </div>
      ) : null}
    </div>
  );
}
