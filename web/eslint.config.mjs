// Next 16 (29/11/2026) : `next lint` n'existe plus, ESLint 9 se lance directement (`npm run lint`).
// Mêmes règles qu'avant (next/core-web-vitals), au format « flat config ».
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    // Règles du compilateur React arrivées avec eslint-config-next 16 : elles signalent 14 motifs
    // déjà en place (lecture de localStorage dans un effet, etc.) qui fonctionnent. Laissées en
    // avertissement pour ne pas mélanger la montée de version et une réécriture des composants.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
