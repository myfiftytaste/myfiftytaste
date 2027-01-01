import Link from "next/link";
import type { ReactNode } from "react";
import SiteHeader, { PageHead } from "../SiteHeader";

// Gabarit commun aux pages Mentions légales et Confidentialité (lot 9).
export const LEGAL_UPDATED = "17 décembre 2026";
export const CONTACT_EMAIL = "contact@50films.fr";

export function Contact() {
  return <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}

export function Author() {
  return (
    <a href="https://letterboxd.com/tanguytare/" target="_blank" rel="noreferrer">
      Tanguytare
    </a>
  );
}

export default function LegalPage({
  title,
  lede,
  children,
  updated = LEGAL_UPDATED,
}: {
  title: string;
  lede: ReactNode;
  children: ReactNode;
  updated?: string;
}) {
  return (
    <main className="pageShell page-divers">
      <SiteHeader />
      <PageHead long crumb={<Link href="/divers">← Divers</Link>} title={title} sub={`Dernière mise à jour : ${updated}`} />
      <article className="legalArticle">
        <div className="legalLede">{lede}</div>
        {children}
        <nav className="legalNav" aria-label="Pages légales">
          <Link href="/mentions-legales">Mentions légales</Link>
          <Link href="/confidentialite">Confidentialité et cookies</Link>
          <Link href="/divers">Retour à Divers</Link>
        </nav>
      </article>
    </main>
  );
}
