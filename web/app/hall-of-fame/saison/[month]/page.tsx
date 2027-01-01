import Link from "next/link";
import { notFound } from "next/navigation";
import { PinImage } from "../../../../components/Pin";
import SiteHeader, { PageHead } from "../../../../components/SiteHeader";
import ContinentMap from "../../../../components/hall-of-fame/ContinentMap";
import { ProfileBubble } from "../../../../components/hall-of-fame/ProfileCard";
import {
  currentMonth,
  closedSeasons,
  getMonthlyRankings,
  MONTH_PATTERN,
  nextMonthLabel,
  seasonTitle,
} from "../../../../lib/hallOfFame";
import { podiumPin } from "../../../../lib/pins";

// Saison close du Hall of Fame (maquette validée le 27/10/2026) : seulement les premiers de chaque
// podium, puis les tops par continent. Ouverte à tous : une saison close est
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
    podium.entries[0] ? [{ key: podium.key, title: podium.title, entry: podium.entries[0] }] : [],
  );
  const previous = seasons[index - 1];
  const next = seasons[index + 1];

  return (
    <main className="pageShell page-hof" data-track="hall">
      <SiteHeader />
      <PageHead
        long
        title={`Saison ${seasonTitle(month)}`}
        sub={
          <>
            Saison close, résultats figés le {nextMonthLabel(month)}. {rankings.participantCount} participant
            {rankings.participantCount === 1 ? "" : "s"}.
          </>
        }
        actions={
          <nav className="hofSeasonNav" aria-label="Saisons">
            {previous ? <Link href={`/hall-of-fame/saison/${previous}`}>← Saison {seasonTitle(previous)}</Link> : null}
            <Link href={next ? `/hall-of-fame/saison/${next}` : "/hall-of-fame"}>
              Saison {seasonTitle(next ?? currentMonth())}
              {next ? "" : " (en cours)"} →
            </Link>
          </nav>
        }
      />

      {winners.length === 0 ? (
        <section className="hofEmptySeason">
          <p>Personne n’a rejoint le Hall of Fame cette saison-là.</p>
        </section>
      ) : (
        <div className="hofBlocks">
          {winners.map(({ key, title, entry }) => (
            <section key={key} className="hofBlock hofWinner">
              <h2>{title}</h2>
              <ProfileBubble
                className="continentWinner"
                username={entry.username}
                card={rankings.cards[entry.username.toLowerCase()]}
                ariaLabel={`${title} : ${entry.username}, ${entry.metricLabel}`}
              >
                <PinImage src={podiumPin(key, 1, month)} />
                <span className="podiumName">@{entry.username}</span>
                <span>{entry.metricLabel}</span>
              </ProfileBubble>
            </section>
          ))}
          <ContinentMap winners={rankings.continentWinners} cards={rankings.cards} />
        </div>
      )}
    </main>
  );
}
