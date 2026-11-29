import Link from "next/link";
import { notFound } from "next/navigation";
import BrandLockup from "../../../../components/BrandLockup";
import ContinentMap from "../../../../components/hall-of-fame/ContinentMap";
import Laurels from "../../../../components/hall-of-fame/Laurels";
import { ProfileBubble } from "../../../../components/hall-of-fame/ProfileCard";
import { avatarColorClass, initials } from "../../../../lib/avatarColor";
import {
  currentMonth,
  closedSeasons,
  getMonthlyRankings,
  MONTH_PATTERN,
  nextMonthLabel,
  seasonTitle,
} from "../../../../lib/hallOfFame";

// Saison close du Hall of Fame (maquette validée le 27/10/2026) : seulement les premiers de chaque
// podium, couronnés de lauriers, sans la carte des continents. Ouverte à tous : une saison close est
// de l'histoire, et ses premiers avaient choisi d'y figurer.
export const dynamic = "force-dynamic";

export default async function SeasonPage({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  // Seules les saisons qui comptent (3 inscrits ou plus) ont une page ; la navigation saute les autres.
  const seasons = MONTH_PATTERN.test(month) ? await closedSeasons() : [];
  const index = seasons.indexOf(month);
  if (index < 0) notFound();

  const rankings = await getMonthlyRankings(month);
  const winners = rankings.podiums.flatMap((podium) =>
    podium.entries[0] ? [{ title: podium.title, entry: podium.entries[0] }] : [],
  );
  const previous = seasons[index - 1];
  const next = seasons[index + 1];

  return (
    <main className="hof-shell pageShell" data-track="hall">
      <header className="siteHeader">
        <BrandLockup />
      </header>
      <nav className="hofSeasonNav" aria-label="Saisons">
        {previous ? (
          <Link href={`/hall-of-fame/saison/${previous}`}>‹ Saison {seasonTitle(previous)}</Link>
        ) : (
          <span />
        )}
        <span className="hofSeasonNavNext">
          <Link href={next ? `/hall-of-fame/saison/${next}` : "/hall-of-fame"}>
            Saison {seasonTitle(next ?? currentMonth())} ›
          </Link>
          {next ? null : <small>(en cours)</small>}
        </span>
      </nav>

      <section className="hofMasthead">
        <h1 className="hofMastheadTitle hofSeasonTitle">Saison {seasonTitle(month)}</h1>
        <p className="hofLede hofLedeCentered">
          Saison close · résultats figés le {nextMonthLabel(month)} · {rankings.participantCount} participant
          {rankings.participantCount === 1 ? "" : "s"}
        </p>
      </section>

      {winners.length === 0 ? (
        <section className="hofEmptySeason">
          <p>Personne n’a rejoint le Hall of Fame cette saison-là.</p>
        </section>
      ) : (
        <ul className="hofWinners">
          {winners.map(({ title, entry }) => (
            <li key={title}>
              <ProfileBubble
                className="hofWinner"
                username={entry.username}
                color={entry.color}
                card={rankings.cards[entry.username.toLowerCase()]}
                ariaLabel={`${title} : ${entry.username}, ${entry.metricLabel}`}
              >
                <span className="hofWinnerTitle">{title}</span>
                <span className="hofWinnerCrown">
                  <Laurels />
                  <span className={`hofAvatar hofWinnerAvatar${avatarColorClass(entry.color)}`}>{initials(entry.username)}</span>
                </span>
                <span className="hofWinnerPseudo">{entry.username}</span>
                <span className="hofWinnerMetric">{entry.metricLabel}</span>
              </ProfileBubble>
            </li>
          ))}
        </ul>
      )}

      {winners.length ? (
        <section className="hofContinentsSection" aria-label="Cinéma du monde par continent">
          <div className="hofContinentsIntro">
            <h2 className="hofContinentsTitle">Les tops par continent</h2>
          </div>
          <ContinentMap winners={rankings.continentWinners} cards={rankings.cards} />
        </section>
      ) : null}
    </main>
  );
}
