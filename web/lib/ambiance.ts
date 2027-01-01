// Thèmes de couleurs (refonte du 01/01/2027). Pur : utilisable côté navigateur.
// Couleurs dans app/da.css ; le choix se fait dans Divers › Thème et reste sur l'appareil (cookie).
export const AMBIANCE_COOKIE = "fifty_ambiance";

export const AMBIANCES = [
  {
    id: "minuit",
    name: "Séance de minuit",
    sub: "Fond noir, titres en couleur.",
    bar: "#14110f",
    head: ["#14110f", "#ffd23f"],
    colors: ["#14110f", "#f2412c", "#ffd23f", "#ff8f4a", "#c4bfff", "#ffd3e1"],
  },
  {
    id: "plein",
    name: "Plein écran",
    sub: "En-têtes vifs, modules pastel.",
    bar: "#3340ff",
    head: ["#3340ff", "#ffffff"],
    colors: ["#ffe796", "#ffd0b0", "#c4bfff", "#bfe0ff", "#c4ebcf", "#ffd3e1"],
  },
  {
    id: "nb",
    name: "Noir et blanc",
    sub: "Et un seul rouge.",
    bar: "#ffffff",
    head: ["#ffffff", "#14110f"],
    colors: ["#14110f", "#57524c", "#f2412c", "#a8a39c", "#e4e1dc", "#ffffff"],
  },
] as const;

export type AmbianceId = (typeof AMBIANCES)[number]["id"];
/** Par défaut pour tout le monde (décision du 01/01/2027). */
export const DEFAULT_AMBIANCE: AmbianceId = "minuit";

const IDS = AMBIANCES.map((ambiance) => ambiance.id).join("|");

export function readAmbiance(): AmbianceId {
  const match = document.cookie.match(new RegExp(`(?:^|; )${AMBIANCE_COOKIE}=(${IDS})`));
  return (match?.[1] as AmbianceId) ?? DEFAULT_AMBIANCE;
}

/** Applique le thème tout de suite (sans recharger) et le retient un an sur cet appareil. */
export function applyAmbiance(id: AmbianceId) {
  document.documentElement.dataset.ambiance = id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", AMBIANCES.find((item) => item.id === id)?.bar ?? "#14110f");
  document.cookie = `${AMBIANCE_COOKIE}=${id}; path=/; max-age=31536000; samesite=lax; secure`;
}

// Lu avant le premier affichage (script dans layout.tsx) : pas de flash du thème par défaut.
export const AMBIANCE_BOOT_SCRIPT = `try{var m=document.cookie.match(/(?:^|; )${AMBIANCE_COOKIE}=(${IDS})/);if(m)document.documentElement.dataset.ambiance=m[1]}catch(e){}`;
