"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { RuntimeStats } from "../lib/fiftyStats";
import { joinSeason } from "../lib/apiClient";
import { selectDisplayBadges, type Badge } from "../lib/badgeSelection";
import { readMyPseudo } from "../lib/myPseudo";
import { letterboxdProfileUrl } from "../lib/username";
import BadgeRow from "./hall-of-fame/BadgeRow";
import SiteHeader, { PageHead } from "./SiteHeader";
import Carousel, { type Highlights } from "./wrapped/Carousel";
import Constellation from "./wrapped/Constellation";
import Duration from "./wrapped/Duration";
import Fixettes, { Facts, type FixettesData } from "./wrapped/Fixettes";
import Passport from "./wrapped/Passport";
import Rating from "./wrapped/Rating";
import Recos from "./wrapped/Recos";
import Severity from "./wrapped/Severity";
import Triangle from "./wrapped/Triangle";

export type Card = {
  id: string;
  title: string;
  value: string | null;
  label: string;
  description: string;
  confidence: "high" | "medium" | "low" | string;
  confidence_label?: string;
  data_source: string;
  // Carte rating_personality : moyennes sur les films comparables (depuis le 26/10/2026).
  user_average?: string | null;
  community_average?: string | null;
  compared_count?: number | null;
  rated_count?: number | null;
};

type GenreBubble = {
  genre: string;
  count: number;
  share: number | null;
  size: number;
  average_user_rating?: number | null;
  average_community_rating?: number | null;
  rating_gap?: number | null;
  films?: {
    title?: string | null;
    year?: number | string | null;
    slug?: string | null;
  }[];
};

type CountryMap = {
  title?: string;
  subtitle?: string;
  countries?: {
    name: string;
    iso2: string | null;
    count: number;
    share: number | null;
    intensity: number;
    films?: { title?: string | null; year?: number | string | null; slug?: string | null }[];
  }[];
  max_count?: number;
  total_country_tags?: number;
};

type Recommendation = {
  slot: "safe_pick" | "deep_cut" | "wild_card" | string;
  title: string;
  year: number | null;
  slug: string;
  letterboxd_url?: string | null;
  score: number;
  reason_text: string;
  genres?: string[];
  countries?: string[];
  runtime?: number | null;
  average_rating?: number | null;
  director?: string | null;
  poster_url?: string | null;
  poster_status?: string | null;
  backdrop_url?: string | null;
};

type LogTimeProfile = {
  average_time?: string | null;
  average_hour_decimal?: number | null;
  period?: string | null;
  label?: string | null;
  description?: string | null;
  data_source?: string | null;
  confidence?: string | null;
};

export type DisplayProfile = {
  // Ajouté par le worker à partir du 28/10/2026 (scripts/fixettes.py) ; absent des profils plus anciens.
  fixettes?: FixettesData | null;
  hero: {
    username: string;
    primary_archetype_id?: string;
    primary_archetype: string;
    subtitle: string;
    one_liner: string;
    social_coverage: number;
    metadata_coverage: number;
    detected_films_count?: number;
    target_films_count?: number;
    profile_quality_status?: string;
  };
  profile_quality?: {
    detected_films_count?: number;
    target_films_count?: number;
    status?: string;
    is_partial?: boolean;
    warning?: string | null;
  };
  average_rating_summary?: {
    value?: number | null;
    scale?: number;
    detected_films_count?: number;
    target_films_count?: number;
  };
  radar_scores?: {
    mainstreamness?: { value_5?: number; label?: string };
    oldness?: { value_5?: number; label?: string };
    endurance?: { value_5?: number; label?: string; raw_value?: number | null };
    reviewness?: { value_5?: number; label?: string };
  };
  radar_editorial?: {
    title?: string;
    subtitle?: string;
    axes?: Record<string, {
      axis_id?: string;
      technical_axis_id?: string;
      label?: string;
      title?: string;
      one_line?: string;
      one_liner?: string;
      cran?: number;
      image?: string | null;
      image_src?: string | null;
      illustration?: string | null;
    }>;
  };
  log_time_profile?: LogTimeProfile | null;
  genre_bubbles?: GenreBubble[];
  country_map?: CountryMap;
  recommendations?: Recommendation[];
  recommendations_status?: {
    available?: boolean;
    unavailable_reason?: string | null;
  };
  recommendations_copy?: {
    eyebrow?: string;
    title?: string;
    subtitle_template?: string;
    unavailable_text?: string;
    slot_labels?: Record<string, string>;
    slot_descriptions?: Record<string, string>;
  };
  highlights_copy?: {
    eyebrow?: string;
    title?: string;
    labels?: Record<string, string>;
  };
  cards_section?: {
    eyebrow?: string;
    title?: string;
  };
  cards: Card[];
  highlights: Highlights;
  warnings: string[];
};

// « 17 décembre » à l'heure de Paris.
const frenchDay = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).replace(/^1 /, "1er ");

export default function ProfileView({
  profile,
  badges = [],
  runtimeStats = null,
  generatedAt = null,
}: {
  profile: DisplayProfile;
  generatedAt?: string | null;
  badges?: Badge[];
  runtimeStats?: RuntimeStats | null;
}) {
  const { hero, radar_scores, cards, highlights, fixettes } = profile;
  // document.referrer reste vide pour une navigation Next.js côté client : la page d'origine passe en paramètre.
  const pathname = usePathname();
  const feedbackHref = pathname ? `/feedback?from=${encodeURIComponent(pathname)}` : "/feedback";
  const filmsCount = profile.profile_quality?.detected_films_count ?? hero.detected_films_count ?? 50;
  const sampleWarning = profile.profile_quality?.warning;
  const averageRating = profile.average_rating_summary?.value;
  const ratingCard = cards.find((card) => card.id === "rating_personality") ?? null;
  const { manual, earned, overflowCount } = selectDisplayBadges(badges);
  // « +4 pins » ne mène à « Mes pins » que sur son propre profil.
  const [mine, setMine] = useState(false);
  // Son propre wrapped fait entrer dans la saison du Hall of Fame, sauf retrait (app/api/hall-of-fame/join).
  const [inSeason, setInSeason] = useState(false);
  useEffect(() => {
    const isMine = readMyPseudo()?.toLowerCase() === hero.username.toLowerCase();
    setMine(isMine);
    if (!isMine) return;
    let cancelled = false;
    joinSeason().then((joined) => !cancelled && setInSeason(joined));
    return () => {
      cancelled = true;
    };
  }, [hero.username]);
  const moreText = `+${overflowCount} pin${overflowCount > 1 ? "s" : ""}`;

  return (
    <main className="pageShell page-wrapped">
      <SiteHeader />
      <div data-track="profil">
        <PageHead
          title="Mon Wrapped"
          sub={
            <>
              <a href={letterboxdProfileUrl(hero.username)} target="_blank" rel="noreferrer">
                <b>@{hero.username}</b>
              </a>
              , tes {filmsCount} derniers films
              {inSeason ? (
                <span className="seasonLine">
                  Tu figures dans le Hall of Fame du mois. <Link href="/hall-of-fame">Voir ou te retirer</Link>
                </span>
              ) : null}
            </>
          }
          actions={
            badges.length ? (
              <BadgeRow
                manual={manual}
                earned={earned}
                more={
                  overflowCount > 0 ? (
                    mine ? (
                      <Link className="pinMore" href="/badges">
                        {moreText}
                      </Link>
                    ) : (
                      <span className="pinMore">{moreText}</span>
                    )
                  ) : null
                }
              />
            ) : null
          }
        />
        {filmsCount < 50 ? (
          <p className="pageHeadNote">
            Ton profil ne compte que {filmsCount} films : Letterboxd n&apos;en montre plus que 10 à la fois.{" "}
            <Link href="/2026">Dépose ton export Letterboxd</Link> pour qu&apos;il en compte jusqu&apos;à 50.
          </p>
        ) : null}
        {sampleWarning ? <p className="pageHeadNote">{sampleWarning}</p> : null}
      </div>

      <div className="mods">
        <Duration
          average={radar_scores?.endurance?.raw_value}
          stats={runtimeStats}
          shortest={highlights.shortest?.value_label}
          longest={highlights.longest?.value_label}
        />
        <Rating average={averageRating} ratedCount={ratingCard?.rated_count} filmsCount={filmsCount} />
        <Severity card={ratingCard} fallbackAverage={averageRating} />
        <Triangle scores={radar_scores} editorial={profile.radar_editorial} />
        <Constellation genres={profile.genre_bubbles} filmsCount={filmsCount} />
        <Passport countries={profile.country_map?.countries} filmsCount={filmsCount} />
        <Recos
          recos={profile.recommendations}
          unavailableReason={profile.recommendations_status?.unavailable_reason}
          copy={profile.recommendations_copy}
        />
        <Carousel highlights={highlights} labels={profile.highlights_copy?.labels} withDirector={!fixettes} />
        {fixettes ? <Fixettes data={fixettes} /> : null}
        {fixettes ? <Facts facts={fixettes.facts} /> : null}
      </div>

      <footer className="siteFooter" aria-label="Informations sur Fifty">
        <p>
          {filmsCount} films analysés{generatedAt ? ` le ${frenchDay(generatedAt)}` : ""}, {Math.round(hero.metadata_coverage * 100)} % retrouvés sur TMDB.
        </p>
        <p>
          Projet indépendant, non affilié à Letterboxd. Trifouillé par{" "}
          <a href="https://letterboxd.com/tanguytare/" target="_blank" rel="noreferrer">
            Tanguytare
          </a>
          .<br />
          <Link href={feedbackHref}>Donner mon avis</Link>, <Link href="/mentions-legales">Mentions légales</Link>,{" "}
          <Link href="/confidentialite">Confidentialité</Link>
        </p>
      </footer>
    </main>
  );
}
