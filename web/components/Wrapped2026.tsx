"use client";

import { useEffect, useRef, useState } from "react";
import { journalEntries, unzipText } from "../lib/letterboxdExport";
import { exportSummary, filmsToMatch, topRecent, wrappedData } from "../lib/wrapped2026";

// Page /2026 : guichet (public/wrapped-2026-guichet.html) où l'on dépose son export Letterboxd, compteur réel pendant
// le rattachement TMDB (flux de /api/wrapped-2026), puis le rideau tombe et le lecteur de stories prend le relais
// (public/wrapped-2026-player.html). Les deux pages sont chargées dans un cadre pour garder leur CSS et leur JS tels quels.
// Le résumé est enregistré 90 jours (lib/wrapped2026Store.ts) pour être revu et partagé par un lien à code imprévisible.

type Meta = Parameters<typeof wrappedData>[1][string];
const POSTER = (p: string | null | undefined) => (p ? `https://image.tmdb.org/t/p/w342${p}` : null);

// vs : wrapped de la personne qui a envoyé le lien « Défier un.e ami.e » (/2026?avec=<code>), comparé à la fin.
export default function Wrapped2026({ vs }: { vs?: { id: string; user: string } & Record<string, unknown> }) {
  const guichet = useRef<HTMLIFrameElement>(null);
  const ready = useRef<string | null>(null);
  const link = useRef<string | null>(null);
  const [player, setPlayer] = useState<string | null>(null);

  useEffect(() => {
    const tell = (msg: object) => guichet.current?.contentWindow?.postMessage(msg, location.origin);

    async function play(input: File | Record<string, string>) {
      try {
        const files = input instanceof File ? await unzipText(await input.arrayBuffer()) : input;
        if (!files["diary.csv"]) return tell({ w26error: "Je ne trouve pas ton journal (diary.csv) là-dedans. Il faut l'export Letterboxd : le ZIP, ou le dossier si ton ordinateur l'a dézippé." });
        const summary = exportSummary(files);
        // Journal complet gardé pour le profil Fifty (page Confidentialité) ; sans effet sur le wrapped en cas d'échec.
        const keepJournal = (meta: Record<string, Meta | null>) => {
          const entries = journalEntries(files, meta);
          if (summary.username && entries.length) {
            fetch("/api/wrapped-2026/journal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: summary.username, entries }) }).catch(() => {});
          }
        };
        if (!summary.diary.length) {
          keepJournal({});
          return tell({ w26error: "Je ne trouve aucun film daté de 2026 dans ton journal Letterboxd : le wrapped part des dates de visionnage." });
        }
        const top = topRecent(summary);
        const films = filmsToMatch(summary).sort((a, b) => Number(top.includes(`${b.t}|${b.y}`)) - Number(top.includes(`${a.t}|${a.y}`)));
        const template = fetch("/wrapped-2026-player.html").then((r) => r.text());
        const res = await fetch("/api/wrapped-2026", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: summary.username, films }) });
        if (!res.ok || !res.body) {
          const body = await res.json().catch(() => ({}));
          return tell({ w26error: body.error ?? "Impossible de retrouver tes films pour l'instant, réessaie dans quelques minutes." });
        }
        // Flux NDJSON : { total }, puis une ligne par film.
        const meta: Record<string, Meta | null> = {};
        const reader = res.body.getReader(), decoder = new TextDecoder();
        let buffer = "", total = films.length, done = 0;
        for (;;) {
          const { value, done: end } = await reader.read();
          if (end) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines.filter(Boolean)) {
            const msg = JSON.parse(line);
            if (msg.total !== undefined) total = msg.total;
            else {
              meta[msg.k] = msg.m;
              done++;
              if (top.includes(msg.k)) tell({ w26posters: top.map((k) => POSTER(meta[k]?.p)) });
            }
            tell({ w26progress: { n: done, total } });
          }
        }
        keepJournal(meta);
        // Enregistrement (90 jours) pour revoir et partager : en cas d'échec, le wrapped se joue quand même, sans lien.
        const wrapped: ReturnType<typeof wrappedData> & { link?: string } = wrappedData(summary, meta);
        const saved = await fetch("/api/wrapped-2026/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wrapped) })
          .then((r) => (r.ok ? r.json() : null)).catch(() => null);
        if (saved?.id) {
          wrapped.link = `${location.origin}/2026/${saved.id}`;
          // Mémoire de ce navigateur : en revenant sur /2026, le guichet et le ticket bleu proposent de revoir ce wrapped
          // (90 jours). Plusieurs dépôts : on garde le plus fourni en films de 2026 (un vieil export redéposé ne
          // remplace pas un plus complet).
          try {
            const n = summary.diary.length;
            const prev = JSON.parse(localStorage.getItem("fifty_wrapped_2026") ?? "null");
            const prevAlive = prev && Date.now() - prev.at < 90 * 864e5;
            if (!prevAlive || n >= (prev.n ?? 0)) {
              localStorage.setItem("fifty_wrapped_2026", JSON.stringify({ path: `/2026/${saved.id}`, at: Date.now(), n }));
            }
          } catch { /* navigation privée */ }
        }
        link.current = saved?.id ? `/2026/${saved.id}` : null;
        // vs n'est pas enregistré : il ne sert qu'à afficher la comparaison.
        const data = JSON.stringify(vs ? { ...wrapped, vs } : wrapped).replace(/</g, "\\u003c");
        ready.current = (await template).replace("__DATA__", () => data);
        tell({ w26ready: { user: summary.username, films: new Set(summary.diary.map((r) => `${r.Name}|${r.Year}`)).size } });
      } catch {
        tell({ w26error: "Je n'arrive pas à lire ce fichier. Il faut le ZIP tel que Letterboxd le télécharge (ou le dossier, si ton ordinateur l'a dézippé)." });
      }
    }

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== guichet.current?.contentWindow) return;
      if (e.data?.w26file instanceof File) play(e.data.w26file);
      else if (e.data?.w26files && typeof e.data.w26files === "object") play(e.data.w26files);
      if (e.data?.w26curtain && ready.current) {
        // Le lien enregistré devient l'adresse de la page : recharger ou partager rouvre ce wrapped.
        if (link.current) history.replaceState(null, "", link.current);
        setPlayer(ready.current);
      }
    };
    addEventListener("message", onMessage);
    return () => removeEventListener("message", onMessage);
  }, [vs]);

  return player
    ? <iframe className="w26Player" srcDoc={player} title="Mon wrapped 2026" allow="clipboard-write; web-share" />
    : <iframe ref={guichet} className="w26Player" src={vs ? `/wrapped-2026-guichet.html?avec=${encodeURIComponent(vs.user)}` : "/wrapped-2026-guichet.html"} title="Ton année 2026 en films" allow="clipboard-write" />;
}
