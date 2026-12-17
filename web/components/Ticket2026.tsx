"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Ticket « Ton année 2026 » en haut à droite de chaque onglet (aperçus validés le 17/12/2026), jusqu'au 31/01/2027.
// Rouge, uni (ondulation légère, reflet) : mène au guichet /2026. Bleu, talon composté qui pend et se balance :
// wrapped déjà fait dans ce navigateur (mémoire posée par components/Wrapped2026.tsx, 90 jours), mène à ce wrapped.
const END = Date.parse("2027-02-01T00:00:00+01:00");
const KEPT_MS = 90 * 24 * 3600 * 1000;

function readTicket(): { href: string; done: boolean } | null {
  if (Date.now() >= END) return null;
  try {
    const saved = JSON.parse(localStorage.getItem("fifty_wrapped_2026") ?? "null");
    if (typeof saved?.path === "string" && saved.path.startsWith("/2026/") && Date.now() - saved.at < KEPT_MS) {
      return { href: saved.path, done: true };
    }
  } catch { /* navigation privée */ }
  return { href: "/2026", done: false };
}

export default function Ticket2026() {
  // Lu après le premier rendu : le serveur ne connaît pas la mémoire du navigateur.
  const [ticket, setTicket] = useState<ReturnType<typeof readTicket>>(null);
  useEffect(() => setTicket(readTicket()), []);
  if (!ticket) return null;

  return (
    <Link href={ticket.href} className={ticket.done ? "ticket2026 ticket2026Done" : "ticket2026"}>
      <span className="ticket2026Main">
        {ticket.done ? null : <span className="ticket2026Shine" aria-hidden="true" />}
        <span className="ticket2026Title">Ton année 2026</span>
        <small>{ticket.done ? "Revois ta rétrospective" : "Ton wrapped 2026 complet"}</small>
      </span>
      <span className="ticket2026Stub" aria-hidden="true">→</span>
    </Link>
  );
}
