"use client";

import { useState } from "react";
import { unzipText, yearStats, type YearStats } from "../lib/letterboxdExport";

const EXPORT_URL = "letterboxd.com/settings/data/";
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const frDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

export default function ExportTest() {
  const [stats, setStats] = useState<YearStats | null>(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(EXPORT_URL);
      setCopied(true);
    } catch {
      setMessage("Copie impossible : sélectionne le lien à la main.");
    }
  }

  async function read(file: File | undefined) {
    if (!file) return;
    setStats(null);
    setMessage("Lecture du fichier…");
    try {
      const result = yearStats(await unzipText(await file.arrayBuffer()), 2026);
      setStats(result);
      setMessage(result ? "" : "Aucun film daté de 2026 dans ton journal Letterboxd.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Fichier illisible.");
    }
  }

  return (
    <>
      <h2>1. Récupère ton export</h2>
      <p>
        Sur Letterboxd, connecte-toi puis appuie sur « Export your data ». Un fichier ZIP se télécharge.
      </p>
      {/* Pas de lien cliquable : l'appli Letterboxd intercepte les liens letterboxd.com (et boucle sur l'export).
          Une adresse collée dans la barre du navigateur, elle, reste dans le navigateur (testé sur Android le 01/12). */}
      <p>
        Copie ce lien, colle-le dans la barre d&apos;adresse de ton navigateur, puis descends jusqu&apos;à « Export
        your data » : <strong>{EXPORT_URL}</strong>
      </p>
      <p>
        <button type="button" onClick={copy}>{copied ? "Lien copié" : "Copier le lien"}</button>
      </p>

      <h2>2. Dépose le fichier ici</h2>
      <p>
        <input type="file" accept=".zip,application/zip" onChange={(event) => read(event.target.files?.[0])} />
      </p>
      {message && <p role="status">{message}</p>}

      {stats && (
        <>
          <h2>3. Tes chiffres 2026{stats.username && ` (${stats.username})`}</h2>
          <ul>
            <li>{stats.entries} visionnages, {stats.films} films différents, {stats.rewatches} revus</li>
            <li>{stats.releasedThisYear} films sortis en 2026</li>
            <li>
              Premier film : {stats.first.Name} ({frDate(stats.first["Watched Date"])}) · dernier : {stats.last.Name} (
              {frDate(stats.last["Watched Date"])})
            </li>
            <li>
              Films par mois :{" "}
              {stats.byMonth.map(([m, n]) => `${MONTHS[Number(m) - 1]} ${n}`).join(", ")}
            </li>
            <li>Jour préféré : le {stats.byDay[0][0]} ({stats.byDay[0][1]} films)</li>
            <li>
              {stats.activeDays} jours avec au moins un film, plus longue série : {stats.bestStreak} jours d&apos;affilée
            </li>
            <li>Record : {stats.busiest.count} films le {frDate(stats.busiest.date)}</li>
            {stats.average !== null && (
              <li>
                Note moyenne : {stats.average.toFixed(2).replace(".", ",")} sur {stats.rated} films notés ·{" "}
                {stats.byRating.map(([r, n]) => `${r.replace(".", ",")}★ ${n}`).join(", ")}
              </li>
            )}
            {stats.tags.length > 0 && (
              <li>Tags : {stats.tags.slice(0, 5).map(([t, n]) => `${t} ${n}`).join(", ")}</li>
            )}
            <li>
              {stats.reviews} critiques, {stats.reviewWords.toLocaleString("fr-FR")} mots
            </li>
            <li>
              {stats.watchlistAdded} films ajoutés à ta watchlist, {stats.liked} films likés
            </li>
          </ul>
        </>
      )}
    </>
  );
}
