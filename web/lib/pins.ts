import type { Badge } from "./badgeSelection";

// Pins (maquettes validées le 01/01/2027) : un dessin par type, le rang se lit sur le rebord.
// Dessins dans public/pins. Les noms en base (« Top 1 Mainstream — octobre 2026 ») ne servent qu'en repli.

const PODIUMS: Record<string, { name: string; text: string }> = {
  mainstream: { name: "Mainstream", text: "Le plus de films vus par un grand nombre de spectateurs." },
  niche: { name: "Niche", text: "A creusé le plus loin dans les films niche." },
  critique: { name: "Critique", text: "A le plus commenté ses visionnages." },
  fantome: { name: "Fantôme", text: "A laissé le moins de traces écrites." },
  nostalgique: { name: "Nostalgique", text: "Le plus tourné vers le cinéma d’hier." },
  sorties_annee: { name: "Sorties de l’année", text: "Le plus à jour sur les sorties de l’année." },
};

const SOLO: Record<string, { file: string; name: string; text?: string }> = {
  fiftyguess: { file: "fiftyguess", name: "FiftyGuess", text: "Le meilleur temps moyen du mois." },
  fiftyguess_serie: { file: "fiftyguess-serie", name: "Série FiftyGuess", text: "4 semaines d’affilée sans rater une affiche." },
  neuil: { file: "neuil", name: "Le Neuil" },
  ame_charitable: { file: "debuts", name: "Là dans les débuts" },
};

const CONTINENT_FILES: Record<string, string> = {
  Europe: "europe",
  Asie: "asie",
  Afrique: "afrique",
  "Amérique du Nord": "amerique-du-nord",
  "Amérique du Sud": "amerique-du-sud",
  Océanie: "oceanie",
};

const RANKS = ["1er", "2e", "3e"];

/** Dessin d'un podium. Le ticket des sorties porte l'année (fichiers 26 à 35). */
export function podiumPin(category: string, rank: number, month?: string | null): string | null {
  if (!(category in PODIUMS) || rank < 1 || rank > 3) return null;
  if (category !== "sorties_annee") return `/pins/${category}-${rank}.svg`;
  const year = Math.min(35, Math.max(26, Number(month?.slice(2, 4)) || 26));
  return `/pins/sorties-${year}-${rank}.svg`;
}

export function continentPin(continent: string): string | null {
  return CONTINENT_FILES[continent] ? `/pins/${CONTINENT_FILES[continent]}.svg` : null;
}

type PinBadge = Pick<Badge, "category" | "rank" | "month" | "label" | "description">;

export function pinSrc(badge: PinBadge): string | null {
  if (badge.category.startsWith("continent:")) return continentPin(badge.category.slice(10));
  if (SOLO[badge.category]) return `/pins/${SOLO[badge.category].file}.svg`;
  return podiumPin(badge.category, badge.rank ?? 1, badge.month);
}

export function pinName(badge: PinBadge): string {
  if (badge.category.startsWith("continent:")) return badge.category.slice(10);
  const podium = PODIUMS[badge.category];
  if (podium) return badge.rank ? `${podium.name}, ${RANKS[badge.rank - 1] ?? `${badge.rank}e`}` : podium.name;
  return SOLO[badge.category]?.name ?? badge.label.split(" — ")[0];
}

export function pinText(badge: PinBadge): string | null {
  if (badge.description) return badge.description;
  if (badge.category.startsWith("continent:")) return "Le plus de films de ce continent.";
  return PODIUMS[badge.category]?.text ?? SOLO[badge.category]?.text ?? null;
}

/** « Saison d'octobre 2026 » ; rien pour un pin hors saison. */
export function pinSeason(badge: PinBadge): string | null {
  if (!badge.month) return null;
  const label = new Date(`${badge.month}-01T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return `Saison ${/^[aâeéiouh]/.test(label) ? "d’" : "de "}${label}`;
}
