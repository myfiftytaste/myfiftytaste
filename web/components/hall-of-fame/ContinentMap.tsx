import { CONTINENTS, type Continent, type ContinentWinner, type ProfileCardData } from "../../lib/hallOfFameTypes";
import { continentPin } from "../../lib/pins";
import { PinImage } from "../Pin";
import { ProfileBubble } from "./ProfileCard";

// Tops par continent : un pin par continent, et la personne qui en a vu le plus de films.
export default function ContinentMap({
  winners,
  cards = {},
}: {
  winners: Partial<Record<Continent, ContinentWinner>>;
  cards?: Record<string, ProfileCardData>;
}) {
  return (
    <section className="hofBlock hofContinents">
      <div>
        <h2>Les tops par continent</h2>
        <p>Un seul cinéphile mis en avant par continent, selon la provenance des films regardés.</p>
      </div>
      <ul>
        {CONTINENTS.map((continent) => {
          const winner = winners[continent];
          const films = winner ? `${winner.filmCount} film${winner.filmCount > 1 ? "s" : ""}` : null;
          return (
            <li key={continent} className={winner ? undefined : "continentFree"}>
              {winner ? (
                <ProfileBubble
                  className="continentWinner"
                  username={winner.username}
                  card={cards[winner.username.toLowerCase()]}
                  films={winner.films}
                  ariaLabel={`${continent} : ${winner.username}, ${films}`}
                >
                  <PinImage src={continentPin(continent)} />
                  <b>{continent}</b>
                  <span className="podiumName">@{winner.username}</span>
                  <span>{films}</span>
                </ProfileBubble>
              ) : (
                <div className="continentWinner">
                  <PinImage src={continentPin(continent)} />
                  <b>{continent}</b>
                  <span>Personne pour l’instant</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
