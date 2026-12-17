import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AmbiancePicker from "../../components/AmbiancePicker";
import SiteHeader, { PageHead } from "../../components/SiteHeader";
import { AMBIANCES_OPEN } from "../../lib/ambiance";

export const metadata: Metadata = { title: "Préférences · Fifty" };

export default function PreferencesPage() {
  if (!AMBIANCES_OPEN) redirect("/divers");
  return (
    <main className="pageShell diversShell">
      <SiteHeader />
      <PageHead title="Préférences" />
      <AmbiancePicker />
    </main>
  );
}
