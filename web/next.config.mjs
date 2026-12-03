import { config as loadEnv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

// En local, DATABASE_URL (et TMDB_API_KEY pour le pipeline Python) vivent
// dans le .env à la racine du monorepo — source unique, déjà celle que
// scripts/migrate.py et worker.py lisent. Next.js ne charge par défaut que
// web/.env*, pas la racine : on le fait nous-mêmes ici.
//
// En production, Vercel injecte ses propres variables d'environnement et ce
// fichier n'existe jamais sur la plateforme (il est gitignoré, jamais
// déployé) : dotenv ne trouve rien et ne fait rien, sans erreur. Aucun
// risque de divergence entre le comportement local et la prod.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
// quiet: true supprime les "tips" promotionnels que dotenv imprime sinon à
// chaque chargement (aucun appel réseau, juste du bruit dans les logs de
// build) — cf. node_modules/dotenv/lib/main.js.
loadEnv({ path: path.join(__dirname, "..", ".env"), quiet: true });

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Coupe /_next/image : seul BrandLockup (SVG) utilise next/image ici, l'optimiseur ne
  // servirait à rien. Gardé après la montée en Next 16 (29/11/2026).
  images: { unoptimized: true },
  // Empêche d'afficher Fifty dans un cadre invisible d'un autre site (audit #17).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // SAMEORIGIN : le wrapped 2026 (/2026) affiche son guichet dans un cadre de Fifty ; les autres sites restent bloqués.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
