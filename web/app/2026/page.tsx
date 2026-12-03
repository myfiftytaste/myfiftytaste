import type { Metadata } from "next";
import Wrapped2026 from "../../components/Wrapped2026";

export const metadata: Metadata = {
  title: "Ton année 2026 en films · Fifty",
  description: "Ton wrapped 2026 complet à partir de ton export Letterboxd.",
};

// Wrapped 2026 (décembre 2026) : accessible seulement par cette adresse, aucun lien depuis le reste de Fifty (décision du 02/12).
export default function Wrapped2026Page() {
  return <Wrapped2026 />;
}
