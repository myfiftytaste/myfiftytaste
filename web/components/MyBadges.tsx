"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import SiteHeader, { PageHead } from "./SiteHeader";
import { MAX_PINNED, selectDisplayBadges, type Badge } from "../lib/badgeSelection";
import { readMyPseudo } from "../lib/myPseudo";
import { pinName, pinText } from "../lib/pins";
import Pin from "./Pin";

// Divers › Mes pins (maquette du 01/01/2027) : les pins hors saison, puis une section par saison, la plus
// récente d'abord. Jusqu'à 3 pins portés sur le profil. En base et dans le code, un pin reste un « badge ».

const SEASONS_SHOWN = 4;

function monthName(month: string) {
  const label = new Date(`${month}-01T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function MyBadges() {
  const [pseudo, setPseudo] = useState<string | null | undefined>(undefined);
  const [badges, setBadges] = useState<Badge[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => setPseudo(readMyPseudo()), []);

  useEffect(() => {
    if (!pseudo) return;
    fetch(`/api/badges/${encodeURIComponent(pseudo)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data: { badges: Badge[]; canEdit: boolean }) => {
        setBadges(data.badges);
        setCanEdit(data.canEdit);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, [pseudo]);

  const { mythic, seasons } = useMemo(() => {
    const all = badges ?? [];
    const byMonth = new Map<string, Badge[]>();
    for (const badge of all.filter((item) => item.month)) {
      byMonth.set(badge.month!, [...(byMonth.get(badge.month!) ?? []), badge]);
    }
    return {
      mythic: all.filter((badge) => !badge.month),
      seasons: Array.from(byMonth.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([month, items]) => ({ month, items: items.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) })),
    };
  }, [badges]);

  const pinnedIds = (badges ?? []).filter((badge) => badge.pinned).map((badge) => badge.id);
  const display = selectDisplayBadges(badges ?? []);

  async function toggle(badge: Badge) {
    if (!canEdit || saving || !pseudo) return;
    const next = badge.pinned ? pinnedIds.filter((id) => id !== badge.id) : [...pinnedIds, badge.id];
    if (next.length > MAX_PINNED) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/badges/${encodeURIComponent(pseudo)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned: next }),
      });
      if (response.ok) setBadges(((await response.json()) as { badges: Badge[] }).badges);
    } finally {
      setSaving(false);
    }
  }

  const worn = display.manual ? [display.manual, ...display.earned] : display.earned;

  function row(badge: Badge) {
    const full = !badge.pinned && pinnedIds.length >= MAX_PINNED;
    const text = pinText(badge);
    return (
      <li key={badge.id} className="pinLine">
        <Pin badge={badge} />
        <span className="pinLineText">
          <b>{pinName(badge)}</b>
          {text ? <span>{text}</span> : null}
        </span>
        {canEdit ? (
          <button
            type="button"
            className="chip"
            aria-pressed={badge.pinned}
            disabled={saving || full}
            title={full ? `Tu portes déjà ${MAX_PINNED} pins : retires-en un d'abord.` : undefined}
            onClick={() => toggle(badge)}
          >
            {badge.pinned ? "Porté" : "Porter"}
          </button>
        ) : null}
      </li>
    );
  }

  const shownSeasons = showAll ? seasons : seasons.slice(0, SEASONS_SHOWN);
  const hasPins = status === "ready" && Boolean(badges?.length);

  return (
    <main className="pageShell page-pins">
      <SiteHeader />
      <PageHead
        crumb={<Link href="/divers">← Divers</Link>}
        title="Mes pins"
        sub={
          hasPins && badges
            ? `${badges.length} pin${badges.length > 1 ? "s" : ""}. Choisis-en jusqu'à ${MAX_PINNED} à porter sur ton profil.`
            : undefined
        }
        actions={
          hasPins ? (
            <div className="pinWorn" role="img" aria-label={`Portés sur ton profil : ${worn.map(pinName).join(" ; ")}`}>
              {worn.map((badge) => (
                <Pin key={badge.id} badge={badge} />
              ))}
            </div>
          ) : null
        }
      />

      {pseudo === null ? (
        <p className="listEmpty">
          Saisis d&apos;abord ton pseudo Letterboxd sur <Link href="/">l&apos;accueil</Link> : tes pins apparaîtront ici.
        </p>
      ) : status === "error" ? (
        <p className="listEmpty">Tes pins n&apos;ont pas pu être chargés. Réessaie dans un instant.</p>
      ) : status === "loading" || !badges ? (
        <p className="listEmpty">Chargement de tes pins…</p>
      ) : badges.length === 0 ? (
        <p className="listEmpty">
          Pas encore de pin. Lance ton wrapped pour entrer dans le Hall of Fame du mois : les podiums et les continents en
          décernent à la fin de chaque mois.
        </p>
      ) : (
        <>
          <div className="pinSections">
            {mythic.length ? (
              <section>
                <h2>Hors saison</h2>
                <ul>{mythic.map(row)}</ul>
              </section>
            ) : null}
            {shownSeasons.map((season) => (
              <section key={season.month}>
                <h2>{monthName(season.month)}</h2>
                <ul>{season.items.map(row)}</ul>
              </section>
            ))}
          </div>
          {seasons.length > SEASONS_SHOWN && !showAll ? (
            <button type="button" className="linkButton" onClick={() => setShowAll(true)}>
              Voir les saisons plus anciennes
            </button>
          ) : null}
          <p className="pinNote">
            {canEdit
              ? "Ton choix est lié à ce navigateur, celui qui a lancé ton wrapped. Sans choix, Fifty montre tes meilleurs classements."
              : "Pour choisir tes pins, lance ton wrapped depuis ce navigateur : c'est lui qui prouve que le profil est le tien."}
          </p>
        </>
      )}
    </main>
  );
}
