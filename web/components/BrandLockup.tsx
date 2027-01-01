import Image from "next/image";
import Link from "next/link";

// La marque « 50 » dans son cadre noir, en haut à gauche de chaque page.
export default function BrandLockup() {
  return (
    <Link href="/" className="brandLockup" aria-label="Fiftyfilms, retour à l’accueil">
      <Image src="/branding/fifty-50.svg" alt="" width={51} height={28} priority unoptimized />
    </Link>
  );
}
