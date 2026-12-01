import type { Metadata } from "next";
import LegalPage from "../../../components/legal/LegalPage";
import ExportTest from "../../../components/ExportTest";

export const metadata: Metadata = { title: "Test wrapped 2026 · Fifty", robots: { index: false } };

// Test de la chaîne « export Letterboxd → ZIP déposé → chiffres 2026 » (1er déc. 2026), sur la branche
// test/wrapped-2026 uniquement. Rien n'est envoyé ni enregistré : le ZIP est lu dans le navigateur.
export default function Wrapped2026TestPage() {
  return (
    <LegalPage
      title="Ton année 2026"
      updated="page de test, 1er décembre 2026"
      lede={<p>Page de test : rien n&apos;est envoyé ni enregistré, ton fichier est lu sur ton téléphone.</p>}
    >
      <ExportTest />
    </LegalPage>
  );
}
