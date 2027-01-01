import type { Metadata } from "next";
import LegalPage, { Author, Contact } from "../../components/legal/LegalPage";

export const metadata: Metadata = { title: "Confidentialité et cookies · Fifty" };

export default function ConfidentialitePage() {
  return (
    <LegalPage
      title="Confidentialité et cookies"
      updated="1er janvier 2027"
      lede={
        <>
          <p>
            En bref : Fifty ne te demande ni compte, ni e-mail, ni mot de passe. Pas de publicité, aucun traceur
            tiers, et une seule mesure d&apos;audience, maison et anonyme : le nombre de clics vers Letterboxd. Le site lit ce que ton profil Letterboxd montre déjà publiquement,
            le transforme en wrapped, et en garde le strict nécessaire, pour une durée limitée.
          </p>
          <p>Le détail, sans jargon inutile, est ci-dessous.</p>
        </>
      }
    >
      <h2>Qui est responsable</h2>
      <p>
        Le responsable du traitement est l&apos;éditeur du site, <Author /> (voir les{" "}
        <a href="/mentions-legales">mentions légales</a>). Pour toute question ou demande : <Contact />.
      </p>

      <h2>Ce que Fifty traite, pourquoi, et combien de temps</h2>
      <div className="legalTableWrap">
        <table className="legalTable">
          <thead>
            <tr>
              <th scope="col">Données</th>
              <th scope="col">Pourquoi</th>
              <th scope="col">Base légale</th>
              <th scope="col">Conservation</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td data-label="Données">
                Le pseudo Letterboxd saisi et le contenu public de son flux RSS : les films enregistrés, leurs dates,
                notes, « j&apos;aime », revisionnages, et la longueur des critiques (le texte des critiques n&apos;est
                pas conservé). Depuis décembre 2026, ce flux ne montre plus que les 10 dernières entrées : chaque entrée
                vue est gardée dans un journal, pour que le profil reste calculé sur les 50 derniers films. Pour ne rien
                manquer entre deux visites, le flux de chaque profil est relu tous les 3 jours.
              </td>
              <td data-label="Pourquoi">Calculer et afficher le profil (le wrapped).</td>
              <td data-label="Base légale">Intérêt légitime : fournir le service demandé, à partir de données rendues publiques.</td>
              <td data-label="Conservation">
                Profil en cache : <strong>6 mois</strong> après son dernier calcul. Un profil consulté plus de 24 h
                après son calcul est recalculé. Journal des entrées : gardé tant que le profil existe, effacé avec lui.
              </td>
            </tr>
            <tr>
              <td data-label="Données">
                Wrapped 2026 (page /2026) : ton export Letterboxd est lu sur ton appareil, le fichier n&apos;est jamais
                envoyé. Les titres et années des films de ton journal 2026 partent vers Fifty pour être retrouvés sur TMDB.
                Pour que tu puisses revoir et partager ton wrapped, son résumé est enregistré : pseudo, films de 2026
                (titre, année, date, note, revisionnage, données TMDB), compteurs (critiques, mots, watchlist,
                « j&apos;aime ») et un extrait de 900 caractères au plus de ta plus longue critique de l&apos;année. Ni le
                fichier, ni les tags, ni les titres de ta watchlist. Si tu ouvres le lien « Compare-toi à moi » d&apos;un
                ami, son résumé est lu par ton navigateur pour calculer votre comparaison ; le lien de comparaison que tu
                peux lui renvoyer contient seulement les codes de vos deux wrapped. Rien de plus n&apos;est enregistré.
              </td>
              <td data-label="Pourquoi">
                Afficher ton wrapped 2026 et le rouvrir par son lien, que seules les personnes à qui tu l&apos;envoies
                peuvent ouvrir (il contient un code impossible à deviner). Mesurer l&apos;usage de la page, et calculer des
                chiffres d&apos;ensemble (par exemple le nombre moyen de films vus) que Fifty peut publier, y compris sur les
                réseaux sociaux : <strong>jamais un pseudo ni les résultats d&apos;une personne</strong>.
              </td>
              <td data-label="Base légale">
                Intérêt légitime : fournir le service que tu demandes en déposant ton export, suivre l&apos;usage de la page
                et faire connaître Fifty avec des chiffres d&apos;ensemble.
              </td>
              <td data-label="Conservation">
                <strong>90 jours</strong> après le dépôt, puis effacement automatique. Les chiffres d&apos;ensemble, qui ne
                désignent personne, sont gardés au-delà. Les films retrouvés sur TMDB sont
                gardés dans un cache commun qui ne contient rien de personnel (titre, année, données du film).
              </td>
            </tr>
            <tr>
              <td data-label="Données">
                Journal de ton export, envoyé quand tu déposes ton export sur /2026 : pour chaque séance de ton journal
                Letterboxd (toutes années), le titre, l&apos;année, les dates d&apos;enregistrement et de visionnage, la note,
                le revisionnage, le lien court Letterboxd de la séance, le nombre de mots de ta critique et, s&apos;ils ont
                été retrouvés, l&apos;identifiant et l&apos;affiche TMDB du film. Jamais le texte des critiques, ni ta
                watchlist, tes listes, tes tags ou tes « j&apos;aime ». Il rejoint le journal des entrées du profil (ligne
                du flux RSS ci-dessus) sous le pseudo indiqué dans ton export ; un nouveau dépôt complète le précédent, et
                une séance retrouvée dans le flux RSS remplace la même séance venue de l&apos;export. Si tu as
                déjà un profil Fifty, il est recalculé avec ce journal.
              </td>
              <td data-label="Pourquoi">
                Calculer ton profil Fifty sur tes 50 derniers films, que le flux RSS ne montre plus en entier.
              </td>
              <td data-label="Base légale">Intérêt légitime : fournir le service que tu demandes en déposant ton export.</td>
              <td data-label="Conservation">
                Avec le profil, effacé avec lui ; sans profil Fifty, <strong>6 mois</strong> après le premier dépôt.
              </td>
            </tr>
            <tr>
              <td data-label="Données">
                Historique des calculs : pseudo, indicateurs du profil (moyennes, genres, pays…) et liste des films
                analysés.
              </td>
              <td data-label="Pourquoi">
                Statistiques de la communauté (par exemple « la moyenne sur Fifty »), réglage et amélioration des
                calculs.
              </td>
              <td data-label="Base légale">Intérêt légitime.</td>
              <td data-label="Conservation">
                <strong>24 mois</strong>.
              </td>
            </tr>
            <tr>
              <td data-label="Données">Journal technique des calculs : pseudo, statut, étape, code d&apos;erreur.</td>
              <td data-label="Pourquoi">Faire tourner la file d&apos;attente et diagnostiquer les pannes.</td>
              <td data-label="Base légale">Intérêt légitime.</td>
              <td data-label="Conservation">
                <strong>30 jours</strong>.
              </td>
            </tr>
            <tr>
              <td data-label="Données">
                Hall of Fame : un instantané des indicateurs du profil est figé au premier calcul de chaque semaine ; le
                classement du mois retient le dernier. Depuis janvier 2027, <strong>saisir ton pseudo sur l&apos;accueil
                ou dans FiftyGuess, puis ouvrir ton wrapped, fait entrer ton profil dans la saison du mois</strong> : ton pseudo, ton rang et le chiffre qui te
                classe peuvent y apparaître, ainsi que dans tes pins. Les saisons précédentes ne montrent que les
                personnes qui avaient choisi « Je veux ma place ».
              </td>
              <td data-label="Pourquoi">Classements mensuels et pins.</td>
              <td data-label="Base légale">
                Intérêt légitime : faire vivre un classement entre membres, à partir de données déjà publiques sur
                Letterboxd. Tu peux <strong>t&apos;y opposer à tout moment</strong>, sans donner de raison, avec « me
                retirer » dans l&apos;onglet Hall of Fame : ton retrait vaut aussi pour les saisons suivantes.
                Consentement pour les saisons d&apos;avant janvier 2027.
              </td>
              <td data-label="Conservation">Conservé comme archive des saisons, supprimé sur simple demande.</td>
            </tr>
            <tr>
              <td data-label="Données">
                FiftyGuess : tes parties (pseudo, mode, temps, nombre d&apos;erreurs). Avec chrono, ton pseudo
                et ton temps apparaissent dans le classement de la semaine.
              </td>
              <td data-label="Pourquoi">Faire tourner le jeu, classement de la semaine et pins.</td>
              <td data-label="Base légale">Exécution du service que tu demandes en lançant une partie.</td>
              <td data-label="Conservation">
                <strong>24 mois</strong>.
              </td>
            </tr>
            <tr>
              <td data-label="Données">
                Formulaire « Donner mon avis » : tes réponses, ton pseudo si tu le donnes, le type d&apos;appareil
                (mobile ou ordinateur) et la page d&apos;où tu viens.
              </td>
              <td data-label="Pourquoi">Améliorer le site.</td>
              <td data-label="Base légale">Intérêt légitime.</td>
              <td data-label="Conservation">
                <strong>24 mois</strong>.
              </td>
            </tr>
            <tr>
              <td data-label="Données">
                Mesure des clics : quand tu ouvres un lien vers Letterboxd ou que les recos arrivent à l&apos;écran, un
                compteur augmente de 1 (date, module, place de la reco, film visé). Ni pseudo, ni adresse IP, ni
                cookie : impossible de savoir qui a cliqué.
              </td>
              <td data-label="Pourquoi">Savoir quels modules et quelles recos servent vraiment, pour les améliorer.</td>
              <td data-label="Base légale">
                Intérêt légitime ; mesure d&apos;audience anonyme et agrégée, dispensée de consentement.
              </td>
              <td data-label="Conservation">
                <strong>24 mois</strong>.
              </td>
            </tr>
            <tr>
              <td data-label="Données">
                Protection contre les abus : une empreinte de ton adresse IP (hachage salé et irréversible, jamais
                l&apos;adresse en clair) et un compteur de requêtes.
              </td>
              <td data-label="Pourquoi">Limiter le nombre de profils lancés et de retours envoyés depuis une même connexion.</td>
              <td data-label="Base légale">Intérêt légitime : sécurité du service.</td>
              <td data-label="Conservation">
                <strong>24 heures</strong>.
              </td>
            </tr>
            <tr>
              <td data-label="Données">Journaux techniques de l&apos;hébergeur Vercel (adresse IP, navigateur, page demandée).</td>
              <td data-label="Pourquoi">Sécurité et bon fonctionnement de l&apos;hébergement.</td>
              <td data-label="Base légale">Intérêt légitime.</td>
              <td data-label="Conservation">Durée courte fixée par Vercel.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Fifty ne vend, ne loue et ne cède aucune donnée. Aucune décision produisant des effets juridiques n&apos;est
        prise à partir de ton profil : les archétypes et classements sont un jeu.
      </p>

      <h2>Si c&apos;est ton pseudo qu&apos;on a saisi</h2>
      <p>
        N&apos;importe qui peut saisir un pseudo Letterboxd public, y compris le tien. Si tu ne veux pas que Fifty
        conserve ton profil, écris à <Contact /> depuis une adresse qui permet de vérifier que le compte est le tien
        (ou en me contactant sur Letterboxd) : tes données seront supprimées de toutes les tables, et ton pseudo
        ajouté à une liste d&apos;exclusion pour qu&apos;il ne soit plus jamais calculé, même si quelqu&apos;un le
        saisit à nouveau.
      </p>

      <h2>Cookies et stockage dans ton navigateur</h2>
      <p>
        Fifty n&apos;utilise que des éléments <strong>strictement nécessaires</strong> à des fonctions que tu
        demandes. Ils sont exemptés de consentement (article 82 de la loi Informatique et Libertés, lignes
        directrices de la CNIL) : c&apos;est pour ça qu&apos;il n&apos;y a pas de bandeau cookies.
      </p>
      <div className="legalTableWrap">
        <table className="legalTable">
          <thead>
            <tr>
              <th scope="col">Nom</th>
              <th scope="col">Type</th>
              <th scope="col">À quoi il sert</th>
              <th scope="col">Durée</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td data-label="Nom">
                <code>fifty_pseudo</code>
              </td>
              <td data-label="Type">Cookie</td>
              <td data-label="À quoi il sert">Retenir le pseudo saisi sur l&apos;accueil ou dans FiftyGuess, pour l&apos;onglet « Mon Wrapped » et la saison du Hall of Fame.</td>
              <td data-label="Durée">1 an</td>
            </tr>
            <tr>
              <td data-label="Nom">
                <code>fifty_wrapped_2026</code>
              </td>
              <td data-label="Type">Stockage local du navigateur</td>
              <td data-label="À quoi il sert">
                Retenir le lien de ton wrapped 2026 (le plus complet si tu en as fait plusieurs) et son nombre de films,
                pour te proposer de le revoir quand tu reviens sur /2026.
              </td>
              <td data-label="Durée">90 jours (ignoré au-delà)</td>
            </tr>
            <tr>
              <td data-label="Nom">
                <code>fifty_owner</code>
              </td>
              <td data-label="Type">Cookie signé, illisible par les scripts de la page</td>
              <td data-label="À quoi il sert">
                Prouver que ce navigateur a lui-même lancé le profil : c&apos;est ce qui permet de te retirer du Hall of
                Fame, de choisir tes pins ou de jouer à FiftyGuess.
              </td>
              <td data-label="Durée">400 jours</td>
            </tr>
            <tr>
              <td data-label="Nom">
                <code>fifty_ambiance</code>
              </td>
              <td data-label="Type">Cookie</td>
              <td data-label="À quoi il sert">Retenir le thème de couleurs choisi dans Divers.</td>
              <td data-label="Durée">1 an</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Tu peux supprimer ces éléments à tout moment depuis les réglages de ton navigateur. Le site fonctionne
        toujours, il oublie simplement ton pseudo.
      </p>

      <h2>Contenus chargés depuis d&apos;autres sites</h2>
      <p>
        Les affiches de films sont chargées directement depuis Letterboxd (a.ltrbxd.com) et TMDB (image.tmdb.org).
        Comme pour toute image, ces services reçoivent alors ton adresse IP et les informations techniques de ton
        navigateur. Les polices, elles, sont hébergées par Fifty.
      </p>

      <h2>Où sont les données, et qui y a accès</h2>
      <ul>
        <li>
          <strong>Neon</strong> (base de données) : serveurs à Londres, au Royaume-Uni, pays reconnu par l&apos;Union
          européenne comme offrant une protection adéquate.
        </li>
        <li>
          <strong>Vercel</strong> (site) et <strong>GitHub</strong> (calcul des profils) : États-Unis. Ces transferts
          sont encadrés par les garanties de ces prestataires (cadre de protection des données UE–États-Unis ou
          clauses contractuelles types de la Commission européenne).
        </li>
        <li>
          <strong>Resend</strong> (États-Unis) transmet chaque retour du formulaire par e-mail à l&apos;éditeur, aux
          mêmes conditions de transfert.
        </li>
        <li>
          <strong>TMDB</strong> reçoit des titres et années de films, jamais de pseudo ni de donnée personnelle.
        </li>
      </ul>
      <p>
        Seul l&apos;éditeur a accès à la base de données. Les échanges sont chiffrés (HTTPS) et les clés d&apos;accès
        ne figurent jamais dans le code.
      </p>

      <h2>Tes droits</h2>
      <p>
        Tu peux demander à accéder à tes données, à les corriger, à les supprimer, à en limiter l&apos;usage, à
        t&apos;opposer à leur traitement ou à les récupérer, en écrivant à <Contact />. Réponse sous un mois au plus.
        Si tu estimes que ta demande n&apos;a pas été traitée correctement, tu peux saisir la CNIL (cnil.fr).
      </p>

      <p>
        Fifty n&apos;a pas de comptes : quelqu&apos;un d&apos;autre peut donc saisir ton pseudo. Si tu vois ton pseudo
        dans le Hall of Fame sans l&apos;avoir voulu, saisis-le sur l&apos;accueil puis clique sur « me retirer », ou écris
        à <Contact /> : il sera enlevé, saisons passées comprises.
      </p>

      <h2>Évolutions</h2>
      <p>
        Cette page sera mise à jour si Fifty change sa façon de traiter les données. Fifty ne rapporte rien
        aujourd&apos;hui ; si un modèle économique apparaît un jour, ces pages seront revues avant.
      </p>
    </LegalPage>
  );
}
