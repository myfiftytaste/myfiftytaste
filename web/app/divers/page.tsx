import type { ReactNode } from "react";
import Link from "next/link";
import SiteHeader, { PageHead } from "../../components/SiteHeader";
import InstallAppRow from "../../components/InstallAppRow";
import UpdateNote from "../../components/UpdateNote";
import { MyPinsPreview, ThemeName } from "../../components/DiversExtras";

// Onglet « Divers » de la barre de navigation (maquette du 26/10/2026).
// Les lignes « Bientôt » restent visibles mais inactives jusqu'à leur lot.
type Row = { title: string; sub: string; href?: string; soon?: boolean; extra?: ReactNode };

// Rangement acté le 27/10/2026 : ce qui te concerne, ce qui concerne Fifty, puis le légal.
const groups: { title: string; rows: (Row | "updateNote" | "install")[] }[] = [
  {
    title: "Moi",
    rows: [
      { title: "Mes pins", sub: "Tous tes pins, et ceux affichés sur ton profil", href: "/badges", extra: <MyPinsPreview /> },
      { title: "Thème", sub: "Les couleurs du site", href: "/preferences", extra: <ThemeName /> },
      "install",
    ],
  },
  {
    title: "À propos de Fifty",
    rows: [
      "updateNote",
      { title: "Le manifeste", sub: "Comment Fifty calcule ton profil", soon: true },
      { title: "Donner mon avis", sub: "Une minute, pas plus.", href: "/feedback?from=/divers" },
    ],
  },
  {
    title: "Infos",
    rows: [
      { title: "Mentions légales", sub: "Qui édite Fifty, où il tourne, d’où viennent les données", href: "/mentions-legales" },
      { title: "Confidentialité et cookies", sub: "Ce qui est gardé, combien de temps, tes droits", href: "/confidentialite" },
    ],
  },
];

function RowContent({ row }: { row: Row }) {
  return (
    <>
      <span className="diversRowText">
        <span className="diversRowTitle">
          {row.title}
        </span>
        <span className="diversRowSub">{row.sub}</span>
      </span>
      {row.soon ? <span className="diversRowSoon">Bientôt</span> : null}
      {row.soon
        ? null
        : (row.extra ?? (
            <span className="diversRowChevron" aria-hidden="true">
              →
            </span>
          ))}
    </>
  );
}

export default function DiversPage() {
  return (
    <main className="pageShell page-divers">
      <SiteHeader />
      <PageHead title="Divers" />
      <div className="diversGrid">
      {groups.map((group) => (
        <section key={group.title} className="diversGroup" aria-label={group.title}>
          <h2>{group.title}</h2>
          <div className="diversList">
            {group.rows.map((row) =>
              row === "updateNote" ? (
                <UpdateNote key="updateNote" variant="row" />
              ) : row === "install" ? (
                <InstallAppRow key="install" />
              ) : row.href ? (
                <Link key={row.title} href={row.href} className="diversRow">
                  <RowContent row={row} />
                </Link>
              ) : (
                <div key={row.title} className="diversRow diversRowSoonRow" aria-disabled="true">
                  <RowContent row={row} />
                </div>
              ),
            )}
          </div>
        </section>
      ))}
      </div>
      <p className="diversFooter">
        Fifty · Projet indépendant, non affilié à Letterboxd · Données films : TMDB · Trifouillé par{" "}
        <a className="signature" href="https://letterboxd.com/tanguytare/" target="_blank" rel="noreferrer">
          Tanguytare
        </a>
      </p>
    </main>
  );
}
