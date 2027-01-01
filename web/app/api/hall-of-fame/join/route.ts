import { NextRequest, NextResponse } from "next/server";
import { getPool, normalizeUsername } from "../../../../lib/db";
import { currentMonth } from "../../../../lib/hallOfFame";
import { MY_PSEUDO_COOKIE } from "../../../../lib/myPseudo";
import { OWNER_COOKIE, verifyOwner } from "../../../../lib/ownerCookie";

// Entrée automatique dans la saison en cours (décision du 01/01/2027), appelée par « Mon Wrapped » une fois affiché.
// - Seulement le pseudo saisi sur l'accueil (fifty_pseudo), et seulement si ce navigateur a lancé ce profil
//   (fifty_owner) : ouvrir le profil d'un ami ne l'inscrit pas.
// - Un retrait dure : le dernier choix connu, toutes saisons confondues, est repris. Qui s'est retiré reste dehors
//   tant qu'il n'a pas cliqué sur « Je veux ma place ».
// - Jamais une saison passée, et jamais un choix déjà fait ce mois-ci.
// opted_in_at reste vide : il ne date que les choix faits à la main (route opt-in).
export async function POST(request: NextRequest) {
  const owner = verifyOwner(request.cookies.get(OWNER_COOKIE)?.value);
  const typed = normalizeUsername(request.cookies.get(MY_PSEUDO_COOKIE)?.value ?? "");
  if (!owner || owner !== typed) return NextResponse.json({ optedIn: null });

  const result = await getPool().query<{ opted_in: boolean | null }>(
    `WITH last_choice AS (
       SELECT opted_in FROM monthly_snapshot
       WHERE username = $2 AND opted_in IS NOT NULL
       ORDER BY month DESC LIMIT 1
     )
     UPDATE monthly_snapshot
     SET opted_in = coalesce(opted_in, (SELECT opted_in FROM last_choice), true)
     WHERE month = $1 AND username = $2
     RETURNING opted_in`,
    [currentMonth(), owner],
  );
  return NextResponse.json({ optedIn: result.rows[0]?.opted_in ?? null });
}
