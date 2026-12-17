import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import NavBar from "../components/NavBar";
import ClickTracker from "../components/ClickTracker";
import InstallPromptCatcher from "../components/InstallPromptCatcher";
import { AMBIANCE_BOOT_SCRIPT, AMBIANCES_OPEN } from "../lib/ambiance";
import VisualThemeProvider from "../components/VisualThemeProvider";
import "./globals.css";

// Charte typo validée le 26/10/2026 : Besley (titres) + Schibsted Grotesk (texte, chiffres).
// Auto-hébergées (next/font/google plante sur Next 14.2.5, cf. UpdateNote.tsx) ; licences OFL dans app/fonts.
const titleFont = localFont({ src: "./fonts/besley.woff2", variable: "--font-title", weight: "400 900", display: "swap" });
// Caveat : écriture manuscrite de la note de mise à jour (auto-hébergée, licence OFL).
const handFont = localFont({ src: "./fonts/caveat.woff2", variable: "--font-hand", weight: "400 700", display: "swap" });
// Big Shoulders Display (lettrage de fronton de cinéma, comme le wrapped 2026) : titre du ticket 2026 (licence OFL).
const ticketFont = localFont({ src: "./fonts/big-shoulders-display-900.woff2", variable: "--font-ticket", weight: "900", display: "swap" });
const bodyFont = localFont({
  src: "./fonts/schibsted-grotesk.woff2",
  variable: "--font-body",
  weight: "400 900",
  display: "swap",
});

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
export const viewport: Viewport = { themeColor: "#0f1a2b", viewportFit: "cover" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${titleFont.variable} ${bodyFont.variable} ${handFont.variable} ${ticketFont.variable}`} suppressHydrationWarning>
      <head>
        {/* Ambiance choisie appliquée avant l'affichage (cookie fifty_ambiance), cf. lib/ambiance.ts. */}
        {AMBIANCES_OPEN ? <script dangerouslySetInnerHTML={{ __html: AMBIANCE_BOOT_SCRIPT }} /> : null}
      </head>
      <body>
        <VisualThemeProvider>
          {children}
          <NavBar />
          <ClickTracker />
          <InstallPromptCatcher />
        </VisualThemeProvider>
      </body>
    </html>
  );
}
