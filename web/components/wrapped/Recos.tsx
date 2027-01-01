"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { track } from "../../lib/track";
import { Module, Poster } from "./Module";

type Reco = {
  slot: string;
  title: string;
  year: number | null;
  letterboxd_url?: string | null;
  reason_text: string;
  director?: string | null;
  poster_url?: string | null;
  poster_status?: string | null;
};
type RecosCopy = { unavailable_text?: string; slot_labels?: Record<string, string>; slot_descriptions?: Record<string, string> };

// Du plus proche de tes goûts au plus éloigné.
const ORDER = ["safe_pick", "deep_cut", "wild_card"];
const LABELS: Record<string, string> = { safe_pick: "Le choix sûr", deep_cut: "Le détour", wild_card: "Le pari" };

export default function Recos({ recos = [], unavailableReason, copy }: { recos?: Reco[]; unavailableReason?: string | null; copy?: RecosCopy }) {
  const list = useRef<HTMLDivElement | null>(null);
  // Mesure des clics : une « vue » quand les cartes arrivent à l'écran (dénominateur des taux).
  const hasRecos = recos.length > 0;
  useEffect(() => {
    const node = list.current;
    if (!hasRecos || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        track("recos", "vue");
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasRecos]);

  if (!hasRecos && !unavailableReason) return null;
  return (
    <Module tone="r" label="Les recos" track="recos" className="modWide">
      <h2>Les recos</h2>
      {hasRecos ? (
        <div className="recos" ref={list}>
          {[...recos].sort((a, b) => ORDER.indexOf(a.slot) - ORDER.indexOf(b.slot)).map((reco, index) => {
            const content = (
              <>
                <Poster title={reco.title} src={reco.poster_status === "verified" ? reco.poster_url : null} index={index} />
                <span className="recoText">
                  <span className="recoSlot">{copy?.slot_labels?.[reco.slot] ?? LABELS[reco.slot] ?? reco.slot}</span>
                  <b>{reco.title}</b>
                  <span>{[reco.year, reco.director].filter(Boolean).join(", ")}</span>
                  <span className="recoWhy">{(copy?.slot_descriptions?.[reco.slot] ?? reco.reason_text).replace(/\s+—\s+/g, " : ")}</span>
                </span>
              </>
            );
            const props = { className: "reco a-ticket", style: { "--d": `${0.1 + index * 0.18}s` } as CSSProperties };
            return reco.letterboxd_url ? (
              <a key={reco.slot} {...props} href={reco.letterboxd_url} target="_blank" rel="noreferrer" data-track-slot={reco.slot}>
                {content}
              </a>
            ) : (
              <article key={reco.slot} {...props}>
                {content}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="lead">{unavailableReason}</p>
      )}
    </Module>
  );
}
