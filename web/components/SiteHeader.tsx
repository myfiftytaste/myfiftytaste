import type { ReactNode } from "react";
import BrandLockup from "./BrandLockup";
import Ticket2026 from "./Ticket2026";

// En-tête commun à tous les onglets (17/12/2026) : barre du haut (logo, ticket 2026), puis ligne de titre de l'onglet.
export default function SiteHeader() {
  return (
    <header className="topBar">
      <BrandLockup />
      <Ticket2026 />
    </header>
  );
}

/** Ligne de titre : petite ligne au-dessus (ambiance), grand titre et ligne d'info à gauche, actions de l'onglet
 * à droite (dessous sur téléphone). */
export function PageHead({ title, kicker, sub, actions }: { title: ReactNode; kicker?: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="pageHead">
      <div>
        {kicker ? <p className="pageHeadTheme">{kicker}</p> : null}
        <h1>{title}</h1>
        {sub ? <p className="pageHeadSub">{sub}</p> : null}
      </div>
      {actions ? <div className="pageHeadActions">{actions}</div> : null}
    </div>
  );
}
