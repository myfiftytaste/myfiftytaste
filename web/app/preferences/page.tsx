import type { Metadata } from "next";
import Link from "next/link";
import AmbiancePicker from "../../components/AmbiancePicker";
import SiteHeader, { PageHead } from "../../components/SiteHeader";

export const metadata: Metadata = { title: "Thème · Fifty" };

export default function PreferencesPage() {
  return (
    <main className="pageShell page-divers">
      <SiteHeader />
      <PageHead
        crumb={<Link href="/divers">← Divers</Link>}
        title="Thème"
        sub="Il change les couleurs du site, rien d’autre. Ton choix reste sur cet appareil."
      />
      <AmbiancePicker />
    </main>
  );
}
