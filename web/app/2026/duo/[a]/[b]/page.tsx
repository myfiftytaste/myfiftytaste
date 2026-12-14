import type { Metadata } from "next";
import Link from "next/link";
import BrandLockup from "../../../../../components/BrandLockup";
import Wrapped2026Player from "../../../../../components/Wrapped2026Player";
import { loadWrapped } from "../../../../../lib/wrapped2026Store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ a: string; b: string }> };

// Comparaison renvoyée par l'ami : /2026/duo/<code de qui a lancé l'invitation>/<code de l'ami>.
// Vue du côté de la première personne (« tu ») ; rien de plus n'est enregistré, les deux résumés existent déjà (90 jours).
async function duo(params: Props["params"]) {
  const { a, b } = await params;
  const [A, B] = await Promise.all([loadWrapped(a).catch(() => null), loadWrapped(b).catch(() => null)]);
  return A && B ? { ...A, vs: { ...B, id: b } } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await duo(params);
  const title = d ? `${d.user} et ${d.vs.user} : vos années cinéma comparées` : "Comparaison · Wrapped 2026 · Fifty";
  return { title, robots: { index: false }, openGraph: { title, description: "Face-à-face, goûts croisés et compatibilité, d'après vos wrapped 2026." } };
}

export default async function DuoPage({ params }: Props) {
  const data = await duo(params);
  if (data) return <Wrapped2026Player data={data} mode="duo" />;
  return (
    <main className="pageShell legalShell">
      <header className="siteHeader"><BrandLockup /></header>
      <article className="legalArticle">
        <h1>Cette séance est terminée</h1>
        <p>L&apos;un des deux wrapped n&apos;existe pas ou a été effacé : on les garde 90 jours.</p>
        <p><Link href="/2026">Fais ton wrapped 2026</Link></p>
      </article>
    </main>
  );
}
