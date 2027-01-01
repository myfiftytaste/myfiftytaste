// Genres TMDB et pays arrivent en anglais depuis le pipeline : traduits à l'affichage seulement,
// les noms anglais restent les clés internes (survol, liens entre bulles et barres).

const GENRES_FR: Record<string, string> = {
  Action: "Action",
  Adventure: "Aventure",
  Animation: "Animation",
  Comedy: "Comédie",
  Crime: "Crime",
  Documentary: "Documentaire",
  Drama: "Drame",
  Family: "Familial",
  Fantasy: "Fantastique",
  History: "Histoire",
  Horror: "Horreur",
  Music: "Musique",
  Mystery: "Mystère",
  Romance: "Romance",
  "Science Fiction": "Science-fiction",
  "TV Movie": "Téléfilm",
  Thriller: "Thriller",
  War: "Guerre",
  Western: "Western",
};

export function genreFr(genre: string): string {
  return GENRES_FR[genre] ?? genre;
}

const regionFr = new Intl.DisplayNames(["fr"], { type: "region" });
const regionEn = new Intl.DisplayNames(["en"], { type: "region" });
// Nom anglais -> code ISO, tiré des noms de pays du navigateur ; USA et UK sont les noms raccourcis du pipeline.
const isoByEnglishName = new Map<string, string>([
  ["USA", "US"],
  ["UK", "GB"],
]);
for (let first = 65; first <= 90; first += 1) {
  for (let second = 65; second <= 90; second += 1) {
    const code = String.fromCharCode(first, second);
    const name = regionEn.of(code);
    if (name && name !== code && !isoByEnglishName.has(name)) isoByEnglishName.set(name, code);
  }
}

// Noms TMDB absents du navigateur, ou qu'il traduit mal (« R.A.S. chinoise de Hong Kong »).
const COUNTRY_OVERRIDES_FR: Record<string, string> = {
  "Hong Kong": "Hong Kong",
  "Hong Kong SAR China": "Hong Kong",
  "Macao SAR China": "Macao",
  "Czech Republic": "République tchèque",
  "Soviet Union": "URSS",
  Yugoslavia: "Yougoslavie",
  Czechoslovakia: "Tchécoslovaquie",
  "East Germany": "RDA",
  Turkey: "Turquie",
  Macao: "Macao",
  "Palestinian Territory": "Palestine",
  "Serbia and Montenegro": "Serbie-et-Monténégro",
  "Côte D'Ivoire": "Côte d’Ivoire",
  "Bosnia and Herzegovina": "Bosnie-Herzégovine",
  "Libyan Arab Jamahiriya": "Libye",
  "Syrian Arab Republic": "Syrie",
};

export function countryFr(name: string, iso2?: string | null): string {
  if (COUNTRY_OVERRIDES_FR[name]) return COUNTRY_OVERRIDES_FR[name];
  const code = iso2 ?? isoByEnglishName.get(name);
  return (code && regionFr.of(code)) || name;
}

// Noms TMDB que la liste du navigateur écrit autrement ; les pays disparus (URSS, RDA…) n'ont pas de code.
const ISO_ALIASES: Record<string, string> = {
  "United States of America": "US",
  "United States": "US",
  "United Kingdom": "GB",
  "Hong Kong": "HK",
  "Hong Kong SAR China": "HK",
  Macao: "MO",
  "Macao SAR China": "MO",
  "Czech Republic": "CZ",
  Turkey: "TR",
  "Palestinian Territory": "PS",
  "Palestinian Territories": "PS",
  "Côte D'Ivoire": "CI",
  "Cote D'Ivoire": "CI",
  "Ivory Coast": "CI",
  "Bosnia and Herzegovina": "BA",
  "Libyan Arab Jamahiriya": "LY",
  "Syrian Arab Republic": "SY",
  Macedonia: "MK",
  Myanmar: "MM",
  Burma: "MM",
  Swaziland: "SZ",
  "Trinidad and Tobago": "TT",
  "Russian Federation": "RU",
  Congo: "CG",
};

/** Code ISO d'un pays : celui du pipeline, sinon retrouvé par son nom (12 pays sur 22 sans code le 01/01/2027). */
export function countryIso2(name: string, iso2?: string | null): string | null {
  return iso2 ?? ISO_ALIASES[name] ?? isoByEnglishName.get(name) ?? null;
}
