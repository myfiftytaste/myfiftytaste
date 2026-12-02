"use client";

import { useState } from "react";
import BrandLockup from "./BrandLockup";
import { unzipText } from "../lib/letterboxdExport";
import { exportSummary, filmsToMatch, wrappedData, YEAR } from "../lib/wrapped2026";

// Page /2026 : export Letterboxd déposé -> rattachement TMDB (route serveur) -> lecteur de stories validé dans l'aperçu
// (public/wrapped-2026-player.html), chargé dans un cadre pour garder son CSS et son JS tels quels.
// shortcut: rien n'est enregistré pour l'instant (décision : enregistrer un résumé), à ajouter avec la migration Neon.

// Pas de lien cliquable : l'appli Letterboxd intercepte les liens letterboxd.com et boucle sur l'export (testé le 01/12).
const EXPORT_URL = "letterboxd.com/settings/data/";

export default function Wrapped2026() {
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const [player, setPlayer] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(EXPORT_URL);
      setCopied(true);
    } catch {
      setStatus("Copie impossible : sélectionne le lien à la main.");
    }
  }

  async function read(file: File | undefined) {
    if (!file) return;
    try {
      setStatus("Lecture de ton export…");
      const summary = exportSummary(await unzipText(await file.arrayBuffer()));
      if (!summary.diary.length) {
        setStatus(`Aucun film daté de ${YEAR} dans ton journal Letterboxd : le wrapped part des dates de visionnage.`);
        return;
      }
      const films = filmsToMatch(summary);
      setStatus(`On prépare ta séance : ${films.length} films à retrouver…`);
      const [res, template] = await Promise.all([
        fetch("/api/wrapped-2026", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: summary.username, films }) }),
        fetch("/wrapped-2026-player.html").then((r) => r.text()),
      ]);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus(body.error ?? "Impossible de retrouver tes films pour l'instant, réessaie dans quelques minutes.");
        return;
      }
      const data = JSON.stringify(wrappedData(summary, body.films ?? {})).replace(/</g, "\\u003c");
      setPlayer(template.replace("__DATA__", () => data));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Fichier illisible.");
    }
  }

  if (player) {
    return <iframe className="w26Player" srcDoc={player} title={`Mon wrapped ${YEAR}`} allow="clipboard-write" />;
  }

  return (
    <main className="pageShell legalShell">
      <header className="siteHeader">
        <BrandLockup />
      </header>
      <article className="legalArticle">
        <h1>Ton année {YEAR} en films</h1>
        <div className="legalLede">
          <p>Toute ton année de cinéma, à partir de ton export Letterboxd. Ton fichier est lu sur ton appareil.</p>
        </div>

        <h2>1. Récupère ton export</h2>
        <p>
          Copie ce lien, colle-le dans la barre d&apos;adresse de ton navigateur, connecte-toi si besoin, puis descends jusqu&apos;à
          « Export your data ». Un fichier ZIP se télécharge.
        </p>
        <p>
          <strong>{EXPORT_URL}</strong>{" "}
          <button type="button" className="w26Btn" onClick={copy}>{copied ? "Lien copié" : "Copier le lien"}</button>
        </p>

        <h2>2. Dépose le fichier ici</h2>
        <p>
          <input type="file" accept=".zip,application/zip" onChange={(event) => read(event.target.files?.[0])} />
        </p>
        {status && <p role="status">{status}</p>}
      </article>
    </main>
  );
}
