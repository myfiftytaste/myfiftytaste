"use client";

import { useEffect, useState } from "react";

// Lecteur de stories du wrapped 2026 (public/wrapped-2026-player.html) avec des données déjà prêtes,
// utilisé par le lien enregistré /2026/<pseudo>-<code>.
export default function Wrapped2026Player({ data }: { data: object }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    const payload = JSON.stringify({ ...data, link: location.href, mode: "view" }).replace(/</g, "\\u003c");
    fetch("/wrapped-2026-player.html").then((r) => r.text()).then((t) => setHtml(t.replace("__DATA__", () => payload)));
  }, [data]);
  return html ? <iframe className="w26Player" srcDoc={html} title="Wrapped 2026" allow="clipboard-write" /> : null;
}
