import type { Badge } from "../lib/badgeSelection";
import { pinSrc } from "../lib/pins";

/** Dessin d'un pin ; la taille vient du CSS. Un type sans dessin garde une étoile sur fond doré. */
export function PinImage({ src }: { src: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="pin" src={src} alt="" draggable={false} />
  ) : (
    <span className="pin pinPlain" aria-hidden="true">
      ★
    </span>
  );
}

export default function Pin({ badge }: { badge: Badge }) {
  return <PinImage src={pinSrc(badge)} />;
}
