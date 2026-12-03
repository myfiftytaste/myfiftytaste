import type { Metadata } from "next";
import Link from "next/link";
import BrandLockup from "../../../components/BrandLockup";
import Wrapped2026Player from "../../../components/Wrapped2026Player";
import { loadWrapped } from "../../../lib/wrapped2026Store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wrapped 2026 · Fifty", robots: { index: false } };

// Wrapped 2026 enregistré, ouvert par son lien (code imprévisible) ; effacé 90 jours après le dépôt.
export default async function SavedWrappedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadWrapped(id).catch(() => null);
  if (data) return <Wrapped2026Player data={data} />;
  return (
    <main className="pageShell legalShell">
      <header className="siteHeader"><BrandLockup /></header>
      <article className="legalArticle">
        <h1>Cette séance est terminée</h1>
        <p>Ce wrapped n&apos;existe pas ou a été effacé : on les garde 90 jours.</p>
        <p><Link href="/2026">Fais ton wrapped 2026</Link></p>
      </article>
    </main>
  );
}
