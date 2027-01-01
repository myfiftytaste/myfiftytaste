import type { Metadata } from "next";
import SiteHeader from "../../components/SiteHeader";
import Fiftyguess from "../../components/Fiftyguess";

export const metadata: Metadata = { title: "FiftyGuess · Fifty" };

// Onglet « Jeu » : Fiftyguess, le jeu de la semaine (lot 11).
export default function JeuPage() {
  return (
    <main className="pageShell page-jeu" data-track="jeu">
      <SiteHeader />
      <Fiftyguess />
    </main>
  );
}
