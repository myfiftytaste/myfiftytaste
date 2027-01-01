import type { ReactNode } from "react";
import BrandLockup from "./BrandLockup";
import Ticket2026 from "./Ticket2026";

// En-tête commun à tous les onglets : logo à gauche, ticket 2026 à droite. Sur ordinateur, les onglets (NavBar)
// se posent entre les deux.
export default function SiteHeader() {
  return (
    <header className="topBar">
      <BrandLockup />
      <Ticket2026 />
    </header>
  );
}

/** Grand titre et ligne d'info, actions de l'onglet à droite (dessous sur téléphone). `long` : titre de plusieurs mots, plus petit. */
export function PageHead({ title, sub, actions, crumb, long = false }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; crumb?: ReactNode; long?: boolean }) {
  return (
    <div className={`pageHead${long ? " pageHeadLong" : ""}`}>
      <div className="pageHeadTitle">
        {crumb ? <p className="pageCrumb">{crumb}</p> : null}
        <h1>{title}</h1>
        {sub ? <p className="pageHeadSub">{sub}</p> : null}
      </div>
      {actions ? <div className="pageHeadActions">{actions}</div> : null}
    </div>
  );
}
