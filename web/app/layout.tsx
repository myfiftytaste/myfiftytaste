import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import NavBar from "../components/NavBar";
import ClickTracker from "../components/ClickTracker";
import InstallPromptCatcher from "../components/InstallPromptCatcher";
import { AMBIANCE_BOOT_SCRIPT, DEFAULT_AMBIANCE } from "../lib/ambiance";
import "./globals.css";
import "./da-themes.css";
import "./da.css";

// Charte du 01/01/2027, celle du wrapped 2026 : Big Shoulders Display (titres, chiffres) + Inter Tight (texte).
// Auto-hébergées, licences OFL dans app/fonts.
const titleFont = localFont({ src: "./fonts/big-shoulders-display-900.woff2", variable: "--font-title", weight: "900", display: "swap" });
// Caveat : écriture manuscrite de la note de mise à jour.
const handFont = localFont({ src: "./fonts/caveat.woff2", variable: "--font-hand", weight: "400 700", display: "swap" });
const bodyFont = localFont({ src: "./fonts/inter-tight.woff2", variable: "--font-body", weight: "100 900", display: "swap" });

const SITE_NAME = "Fifty";
const SITE_DESCRIPTION = "Un profil cinéma construit à partir de ton activité Letterboxd.";

export const metadata: Metadata = {
  // Nécessaire pour que l'URL de l'image Open Graph ci-dessous soit résolue
  // en absolu (WhatsApp/Discord ne suivent pas les chemins relatifs).
  // Domaine officiel depuis le 22/10/2026 (myfiftytaste.vercel.app reste actif).
  metadataBase: new URL("https://50films.fr"),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  // iPhone, une fois Fifty ajouté à l'écran d'accueil : plein écran, nom sous l'icône, barre
  // d'état noire et opaque (le contenu commence sous l'heure, rien ne passe sous l'encoche).
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black" },
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [{ url: "/branding/og-fifty.png", width: 1200, height: 630 }],
  },
};

// viewport-fit=cover : sans lui, iOS ignore env(safe-area-inset-*) et la barre d'onglets
// passerait sous la barre d'accueil de l'iPhone en mode application.
export const viewport: Viewport = { themeColor: "#14110f", viewportFit: "cover" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      data-ambiance={DEFAULT_AMBIANCE}
      className={`${titleFont.variable} ${bodyFont.variable} ${handFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Thème choisi appliqué avant l'affichage (cookie fifty_ambiance), cf. lib/ambiance.ts. */}
        <script dangerouslySetInnerHTML={{ __html: AMBIANCE_BOOT_SCRIPT }} />
      </head>
      <body>
        <div className="pageContent">{children}</div>
        <NavBar />
        <ClickTracker />
        <InstallPromptCatcher />
      </body>
    </html>
  );
}
