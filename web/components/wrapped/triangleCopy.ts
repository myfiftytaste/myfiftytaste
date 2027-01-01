export type AxisId = "mainstreamness" | "oldness" | "reviewness";

type MethodCopy = { intro: string; steps: string[] };

// Méthode de calcul de chaque axe, lue sous le triangle.
export const radarBackCopy: Record<AxisId, MethodCopy> = {
  mainstreamness: {
    intro: "Chaque film reçoit un score de popularité (0 à 100) sur une échelle logarithmique entre 1 000 vues (très niche) et 1 million de vues (très mainstream), puis on fait la moyenne sur tes films.",
    steps: [
      "1/5 : score moyen de 0 à 45/100",
      "2/5 : score moyen de 46 à 65/100",
      "3/5 : score moyen de 66 à 80/100",
      "4/5 : score moyen de 81 à 92/100",
      "5/5 : score moyen de 93 à 100/100",
    ],
  },
  oldness: {
    intro: "Mesuré à partir de l’année moyenne de sortie de tes films récents.",
    steps: [
      "1/5 : moyenne avant 1975",
      "2/5 : moyenne entre 1975 et 1989",
      "3/5 : moyenne entre 1990 et 2004",
      "4/5 : moyenne entre 2005 et 2015",
      "5/5 : moyenne à partir de 2016",
    ],
  },
  reviewness: {
    intro: "On mesure le nombre de films loggés sous lesquels tu as laissé une review.",
    steps: [
      "1/5 : 0 à 8 reviews",
      "2/5 : 9 à 17 reviews",
      "3/5 : 18 à 29 reviews",
      "4/5 : 30 à 42 reviews",
      "5/5 : 43 à 50 reviews",
    ],
  },
};

// Méthode du recalibrage de novembre 2026 (mainstream + époque), affichée dès
// que le profil a été calculé avec (champ median_views présent).
export const radarBackCopyRecalibrated: Partial<Record<AxisId, MethodCopy>> = {
  mainstreamness: {
    intro:
      "On prend les vues Letterboxd de chacun de tes films. Si on ne les a pas, on estime ses vues d’après la place du film parmi ceux de son année (TMDB). On identifie ton film mainstream « médian » et on te situe parmi les profils Fifty grâce à une ventilation par crans. Répartition des profils Fifty : 10 % au cran 1, 20 % au 2, 40 % au 3, 20 % au 4, 10 % au 5.",
    steps: [
      "1/5 : film médian sous 104 000 vues",
      "2/5 : de 104 000 à 194 000 vues",
      "3/5 : de 194 000 à 321 000 vues",
      "4/5 : de 321 000 à 796 000 vues",
      "5/5 : au-delà de 796 000 vues",
    ],
  },
  oldness: {
    intro:
      "On mesure l’âge moyen de tes films par années écoulées depuis leur sortie. Là aussi, on te situe parmi les profils Fifty en ventilant par crans ces années écoulées. Répartition des profils Fifty : 10 % au cran 1, 20 % au 2, 40 % au 3, 20 % au 4, 10 % au 5.",
    steps: [
      "1/5 : âge moyen de 19 ans ou plus",
      "2/5 : de 17 à 19 ans",
      "3/5 : de 13 à 17 ans",
      "4/5 : de 10 à 13 ans",
      "5/5 : moins de 10 ans",
    ],
  },
};
