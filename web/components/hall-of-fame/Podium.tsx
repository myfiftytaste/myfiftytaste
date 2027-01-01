import type { ProfileCardData } from "../../lib/hallOfFameTypes";
import type { AvatarColor } from "../../lib/avatarColor";
import { podiumPin } from "../../lib/pins";
import { PinImage } from "../Pin";
import { ProfileBubble } from "./ProfileCard";

export type PodiumEntry = {
  rank: 1 | 2 | 3;
  username: string;
  metricLabel: string;
  color?: AvatarColor;
};

// Un podium (maquette du 01/01/2027) : le pin de chaque rang, le pseudo, la marche.
export default function Podium({
  category,
  month,
  title,
  sub,
  entries,
  masked = false,
  cards = {},
}: {
  /** Clé du classement (mainstream, niche…), pour le dessin des pins. */
  category: string;
  month: string;
  title: string;
  sub: string;
  entries: PodiumEntry[];
  // Encadrés de profil, par pseudo en minuscules (absent hors saison).
  cards?: Record<string, ProfileCardData>;
  // Visiteur hors saison : la page n'envoie que rang et métrique, jamais le pseudo.
  masked?: boolean;
}) {
  return (
    <section className="hofBlock">
      <div>
        <h2>{title}</h2>
        <p>{sub}</p>
      </div>
      {entries.length === 0 ? (
        <p className="hofPodiumEmpty">
          <b>C’est trop calme… j’aime pas trop beaucoup ça.</b>
          <br />
          Personne à classer sur le podium pour l’instant ce mois-ci.
        </p>
      ) : (
        <div className="podium">
          {entries.map((entry) => {
            const pin = <PinImage src={podiumPin(category, entry.rank, month)} />;
            const step = (
              <span className="podiumStep">
                <span className="podiumRank">{entry.rank}</span>
                <span>{entry.metricLabel}</span>
              </span>
            );
            return masked ? (
              <div
                key={entry.rank}
                className={`podiumPlace podiumPlace${entry.rank}`}
                role="img"
                aria-label={`Rang ${entry.rank}, pseudo masqué, ${entry.metricLabel}`}
              >
                {pin}
                <span className="podiumName podiumHidden">cinéphile</span>
                {step}
              </div>
            ) : (
              <ProfileBubble
                key={entry.rank}
                username={entry.username}
                card={cards[entry.username.toLowerCase()]}
                ariaLabel={`${entry.username}, ${entry.metricLabel}, rang ${entry.rank}`}
                className={`podiumPlace podiumPlace${entry.rank}`}
              >
                {pin}
                <span className="podiumName">@{entry.username}</span>
                {step}
              </ProfileBubble>
            );
          })}
        </div>
      )}
    </section>
  );
}
