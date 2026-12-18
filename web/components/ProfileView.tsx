"use client";

import type { RuntimeStats } from "../lib/fiftyStats";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AverageRatingCard from "./AverageRatingCard";
import GenreBubbles from "./GenreBubbles";
import Fixettes, { type FixettesData } from "./Fixettes";
import HighlightsCarousel, { type Highlights } from "./HighlightsCarousel";
import RadarChart from "./RadarChart";
import DiscoveryTipCard from "./recap/DiscoveryTipCard";
import ProfileBadgesHeader from "./recap/ProfileBadgesHeader";
import type { AvatarColor } from "../lib/avatarColor";
import Recommendations from "./Recommendations";
import RuntimeFilmstrip from "./RuntimeFilmstrip";
import SeverityGauge from "./SeverityGauge";
import WorldMap from "./WorldMap";
import { useVisualTheme } from "./VisualThemeProvider";
import type { Badge } from "../lib/badgeSelection";
import SiteHeader, { PageHead } from "./SiteHeader";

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

function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

// « 17 décembre » à l'heure de Paris.
const frenchDay = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });

export default function ProfileView({
  profile,
  badges = [],
  runtimeStats = null,
  avatarColor = null,
  generatedAt = null,
}: {
  profile: DisplayProfile;
  generatedAt?: string | null;
  badges?: Badge[];
  avatarColor?: AvatarColor | null;
  runtimeStats?: RuntimeStats | null;
}) {
  const {
    hero,
    radar_scores,
    radar_editorial,
    genre_bubbles,
    country_map,
    recommendations,
    recommendations_status,
    recommendations_copy,
    highlights_copy,
    cards,
    highlights,
    fixettes,
  } = profile;
  const theme = useVisualTheme();
  // document.referrer reste vide pour une navigation Next.js côté client
  // (Link ne déclenche pas un vrai rechargement) : on passe la page d'origine
  // en query param plutôt que de compter dessus.
  const pathname = usePathname();
  const feedbackHref = pathname ? `/feedback?from=${encodeURIComponent(pathname)}` : "/feedback";
  const detectedFilmsCount =
    profile.profile_quality?.detected_films_count ?? hero.detected_films_count ?? 50;
  const targetFilmsCount = profile.profile_quality?.target_films_count ?? hero.target_films_count ?? 50;
  const sampleWarning = profile.profile_quality?.warning;
  const averageRating = profile.average_rating_summary?.value;
  const averageRatingScale = profile.average_rating_summary?.scale;
  const letterboxdProfileUrl = `https://letterboxd.com/${hero.username}/`;
  const ratingCard = cards.find((card) => card.id === "rating_personality") ?? null;
  const runtimeCard = cards.find((card) => card.id === "runtime_profile") ?? null;
  const averageRuntimeMinutes = radar_scores?.endurance?.raw_value;

  return (
    <main className="pageShell">
      <SiteHeader />
      <PageHead
        title="Mon Wrapped"
        sub={
          <>
            @{hero.username} · tes <b>{detectedFilmsCount} derniers films</b>
            {generatedAt ? ` · mis à jour le ${frenchDay(generatedAt)}` : null}
          </>
        }
        actions={<span className="pageHeadTheme">Ambiance : {theme.label}</span>}
      />
      {detectedFilmsCount < 50 ? (
        <p className="pageHeadNote">
          Ton profil ne compte que {detectedFilmsCount} films : Letterboxd n&apos;en montre plus que 10 à la fois.{" "}
          <Link href="/2026">Dépose ton export Letterboxd</Link> pour qu&apos;il en compte jusqu&apos;à 50.
        </p>
      ) : null}

      <section className="headerBand" aria-label="Profil" data-track="profil">
        <ProfileBadgesHeader username={hero.username} letterboxdUrl={letterboxdProfileUrl} badges={badges} avatarColor={avatarColor} />
        {/* Durée moyenne remontée à droite du profil (retours du 27/10/2026) : la jauge prend sa place. */}
        <RuntimeFilmstrip card={runtimeCard} averageMinutes={averageRuntimeMinutes} variant="hero" scale={runtimeStats} />
      </section>
      <DiscoveryTipCard />

      <section className="heroTop heroTopWithTheme">
        <AverageRatingCard
          average={averageRating}
          scale={averageRatingScale}
          detectedFilmsCount={detectedFilmsCount}
        />
        <div className="heroPanelWrap">
          <p className="heroCoverageLine" tabIndex={0}>
            {detectedFilmsCount}/{targetFilmsCount} films analysés, {formatPercent(hero.metadata_coverage)}{" "}
            couverts par l&apos;algorithme
            <span className="heroCoverageTooltip" role="tooltip">
              Fiabilité&nbsp;: {ratingCard?.confidence_label ?? "—"}
            </span>
          </p>
          <aside className="heroPanel" aria-label="Profile coverage">
            <SeverityGauge card={ratingCard} fallbackAverage={averageRating} />
          </aside>
        </div>
      </section>

      {sampleWarning ? (
        <section className="sampleWarning" aria-label="Profile sample warning">
          <p>{sampleWarning}</p>
        </section>
      ) : null}

      <RadarChart radarScores={radar_scores} radarEditorial={radar_editorial} />

      <div data-track="constellation" style={{ display: "contents" }}>
        <GenreBubbles genreBubbles={genre_bubbles} detectedFilmsCount={detectedFilmsCount} />
      </div>

      <div data-track="passeport" style={{ display: "contents" }}>
        <WorldMap countryMap={country_map} />
      </div>

      <Recommendations
        recommendations={recommendations}
        detectedFilmsCount={detectedFilmsCount}
        unavailableReason={recommendations_status?.unavailable_reason}
        copy={recommendations_copy}
      />

      <section className="highlightsSection" aria-label="Le Carrousel" data-track="carrousel">
        <div className="sectionHeading">
          <h2>{highlights_copy?.title ?? "Le Carrousel"}</h2>
          {/* Le cinéaste quitte le carrousel quand Les Fixettes l'affichent (PR #53). */}
          <p>{fixettes ? "Toi, en 6 films clés" : "Toi, en 6 films clés et 1 réal"}</p>
        </div>
        <HighlightsCarousel highlights={highlights} copy={highlights_copy} withDirector={!fixettes} />
      </section>

      <div data-track="fixettes" style={{ display: "contents" }}>
        <Fixettes data={fixettes} />
      </div>

      <footer className="siteFooter" aria-label="Informations sur Fifty">
        <p>
          Fifty · Profil généré à partir des 50 derniers films loggés par
          l&apos;utilisateur sur Letterboxd
        </p>
        <p>
          Trifouillé par{" "}
          <a href="https://letterboxd.com/tanguytare/" target="_blank" rel="noreferrer">
            Tanguytare
          </a>{" "}
          · Projet indépendant, non affilié à Letterboxd · <Link href={feedbackHref}>Donner mon avis</Link> ·{" "}
          <Link href="/mentions-legales">Mentions légales</Link> · <Link href="/confidentialite">Confidentialité</Link>
        </p>
      </footer>
    </main>
  );
}
