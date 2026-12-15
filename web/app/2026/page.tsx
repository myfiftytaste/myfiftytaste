import type { Metadata } from "next";
import Wrapped2026 from "../../components/Wrapped2026";
import { loadWrapped } from "../../lib/wrapped2026Store";

type Props = { searchParams: Promise<{ avec?: string | string[] }> };

// Lien « Défier un.e ami.e » : /2026?avec=<code du wrapped de qui l'envoie>.
// shortcut: comparaison mise en pause le 15/12 (bouton retiré de la fin), passer DUO à true pour la réactiver.
const DUO = false;
async function inviter(searchParams: Props["searchParams"]) {
  if (!DUO) return null;
  const avec = (await searchParams).avec;
  if (typeof avec !== "string") return null;
  const data = await loadWrapped(avec).catch(() => null);
  return data ? { ...data, id: avec } : null;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const vs = await inviter(searchParams);
  if (!vs) return { title: "Ton année 2026 en films · Fifty", description: "Ton wrapped 2026 complet à partir de ton export Letterboxd." };
  const title = `${vs.user} t'invite à comparer vos années cinéma`;
  const description = "Fais ton wrapped 2026 à partir de ton export Letterboxd, puis découvre votre face-à-face et votre compatibilité.";
  return { title, description, robots: { index: false }, openGraph: { title, description } };
}

// Wrapped 2026 (décembre 2026) : accessible seulement par cette adresse, aucun lien depuis le reste de Fifty (décision du 02/12).
export default async function Wrapped2026Page({ searchParams }: Props) {
  const vs = await inviter(searchParams);
  return <Wrapped2026 vs={vs ?? undefined} />;
}
