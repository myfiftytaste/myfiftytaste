"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { scheduledTheme, visualThemes, type VisualTheme } from "../lib/visualThemes";

const defaultThemeId = "hanabi";
const sessionThemeKey = "myfiftytaste-visual-theme";

const VisualThemeContext = createContext<VisualTheme>(
  visualThemes.find((item) => item.id === defaultThemeId) ?? visualThemes[0],
);

function getRandomTheme(): VisualTheme {
  const rotating = visualThemes.filter((item) => !item.scheduledOnly);
  return rotating[Math.floor(Math.random() * rotating.length)] ?? visualThemes[0];
}

export function useVisualTheme() {
  return useContext(VisualThemeContext);
}

export default function VisualThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [theme, setTheme] = useState<VisualTheme>(
    visualThemes.find((item) => item.id === defaultThemeId) ?? visualThemes[0],
  );
  const [isThemeReady, setIsThemeReady] = useState(false);
  const pathname = usePathname() ?? "";

  useEffect(() => {
    let selectedTheme = getRandomTheme();
    const requestedThemeId = new URLSearchParams(window.location.search).get("theme");
    const requestedTheme = visualThemes.find((item) => item.id === requestedThemeId);
    const datedTheme = scheduledTheme();
    if (datedTheme && !requestedTheme) {
      setTheme(datedTheme);
      setIsThemeReady(true);
      return;
    }

    try {
      const storedThemeId = window.sessionStorage.getItem(sessionThemeKey);
      const storedTheme = visualThemes.find((item) => item.id === storedThemeId);
      selectedTheme = requestedTheme ?? storedTheme ?? selectedTheme;

      if (requestedTheme || !storedTheme) {
        window.sessionStorage.setItem(sessionThemeKey, selectedTheme.id);
      }
    } catch {
      selectedTheme = requestedTheme ?? selectedTheme;
      // Storage can be unavailable in restrictive browser modes; keep the one-time selection.
    }

    setTheme(selectedTheme);
    setIsThemeReady(true);
  }, []);

  // Depuis les ambiances (27/10/2026), le fond de film ne fournit que son image : les couleurs
  // (accent, surfaces, bordures) viennent de l'ambiance choisie, cf. globals.css.
  const cssVars = useMemo(
    () => ({
      "--theme-background-image": `url(${theme.background})`,
      "--theme-background-position": theme.backgroundPosition,
      "--theme-background-overlay": theme.backgroundOverlay,
    }) as CSSProperties,
    [theme],
  );

  return (
    <VisualThemeContext.Provider value={theme}>
      <div
        className={`visualThemeRoot${isThemeReady ? " visualThemeReady" : ""}`}
        style={cssVars}
        data-visual-theme={theme.id}
      >
        <div className="pageThemeBackground" aria-hidden="true" />
        <div className="pageContent">{children}</div>
        {/* Ambiance en bas à droite de tous les onglets, au-dessus de la barre d'onglets (pas sur le wrapped 2026). */}
        {isThemeReady && !pathname.startsWith("/2026") ? <p className="themeCredit">Ambiance : <i>{theme.label.replace(/, \d{4}$/, "")}</i>{theme.label.match(/, \d{4}$/)?.[0]}</p> : null}
      </div>
    </VisualThemeContext.Provider>
  );
}
