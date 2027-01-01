import { cookies } from "next/headers";
import ContinentMap from "../../components/hall-of-fame/ContinentMap";
import HallOfFameCTA from "../../components/hall-of-fame/HallOfFameCTA";
import Podium from "../../components/hall-of-fame/Podium";
import Link from "next/link";
import { closedSeasons, currentMonth, getMonthlyRankings, getOptInStatus, nextMonthLabel, seasonTitle } from "../../lib/hallOfFame";
import { MY_PSEUDO_COOKIE } from "../../lib/myPseudo";
import { OWNER_COOKIE, verifyOwner } from "../../lib/ownerCookie";
import { normalizeUsername, USERNAME_PATTERN } from "../../lib/username";
import SiteHeader, { PageHead } from "../../components/SiteHeader";

// Rankings depend on live opt-in state written by the API route, so this
// page must never be statically cached — recomputed on every request.
export const dynamic = "force-dynamic";

export default async function HallOfFamePage() {
  const month = currentMonth();
  const [rankings, seasons] = await Promise.all([getMonthlyRankings(month), closedSeasons()]);
  const previous = seasons[seasons.length - 1];
  const podiumsByKey = Object.fromEntries(rankings.podiums.map((podium) => [podium.key, podium]));
  // Le choix exige le cookie signé fifty_owner (posé par POST /api/profile). fifty_pseudo, lui, ne
  // sert qu'au lien « Mon wrapped » : sans cookie signé valide, le statut reste « none ».
  const cookieStore = await cookies();
  const myPseudo = verifyOwner(cookieStore.get(OWNER_COOKIE)?.value);
  const rawPseudo = normalizeUsername(cookieStore.get(MY_PSEUDO_COOKIE)?.value ?? "");
  const wrappedPseudo = myPseudo ?? (USERNAME_PATTERN.test(rawPseudo) ? rawPseudo : null);
  const status = await getOptInStatus(month, myPseudo);
  // Hors saison : seul le premier podium est rendu, sans pseudos. Rien d'autre ne part vers le navigateur
  // (le flou n'est qu'un effet visuel, l'anonymat vient d'ici).
  const locked = status !== "in";
  const teaser = podiumsByKey.mainstream;
  const maskedEntries = teaser.entries.map((entry) => ({ rank: entry.rank, username: "", metricLabel: entry.metricLabel }));

  return (
    <main className="pageShell page-hof" data-track="hall">
      <SiteHeader />
      <PageHead
        title="Hall of Fame"
        sub={
          <>
            Saison {seasonTitle(month)}, {rankings.participantCount} profil{rankings.participantCount === 1 ? "" : "s"}. Nouveau
            tirage le {nextMonthLabel(month)}.
          </>
        }
        actions={
          <>
            {previous ? (
              <nav className="hofSeasonNav" aria-label="Saisons">
                <Link href={`/hall-of-fame/saison/${previous}`}>← Saison {seasonTitle(previous)}</Link>
              </nav>
            ) : null}
            {status === "in" || status === "out" ? <HallOfFameCTA username={myPseudo} month={month} status={status} /> : null}
          </>
        }
      />
      {locked ? null : (
        <p className="hofLede">
          <span className="verbPointer">Clique</span>
          <span className="verbTouch">Appuie</span> sur un pseudo pour découvrir le profil Letterboxd derrière&nbsp;!
        </p>
      )}

      {status === "undecided" || status === "none" ? (
        <HallOfFameCTA username={myPseudo} wrappedPseudo={wrappedPseudo} month={month} status={status} />
      ) : null}

      {rankings.participantCount > 0 && locked ? (
        <section className="hofLocked" aria-label="Aperçu du Hall of Fame">
          <Podium category="mainstream" month={month} title={teaser.title} sub={teaser.sub} entries={maskedEntries} masked />
          <div className="hofLockedVeil">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <p className="hofLockedTitle">Qui est sur le podium&nbsp;?</p>
            <p className="hofLede hofLedeCentered">
              Les pseudos et les autres classements se dévoilent quand tu rejoins la saison.
            </p>
          </div>
        </section>
      ) : rankings.participantCount === 0 ? (
        <section className="hofEmptySeason">
          <p>Personne n’a encore rejoint le Hall of Fame de ce mois. Reviens bientôt.</p>
        </section>
      ) : (
        <div className="hofBlocks">
          {rankings.podiums.map((podium) => (
            <Podium
              key={podium.key}
              category={podium.key}
              month={month}
              title={podium.title}
              sub={podium.sub}
              cards={rankings.cards}
              entries={podium.entries}
            />
          ))}
          <ContinentMap winners={rankings.continentWinners} cards={rankings.cards} />
        </div>
      )}
    </main>
  );
}
