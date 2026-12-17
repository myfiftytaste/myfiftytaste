// Réveil du worker GitHub Actions (incident du 19/09/2026, suite du 29/09) :
// le cron */5 dans .github/workflows/worker.yml n'est pas fiable seul (GitHub
// le limite fortement sur un repo gratuit — observé à ~1 passage toutes les
// 4-5h au lieu de toutes les 5 min). On déclenche donc le workflow à la
// demande via workflow_dispatch dès qu'un job est créé/retrouvé ici, et le
// cron ne sert plus que de filet de sécurité. Best-effort strict : si
// GH_dispatch_token est absent ou si l'appel échoue, on ne bloque jamais la
// réponse à l'utilisateur — le cron finira par traiter le job de toute façon.
// Nom de variable en minuscules (GH_dispatch_token, pas GH_DISPATCH_TOKEN) :
// c'est le nom exact tel que créé côté Vercel, non modifiable depuis là-bas —
// le code s'aligne dessus plutôt que l'inverse.
// Le statut de GitHub n'est plus renvoyé au public (audit du 26/10/2026, #7) :
// un échec va dans les logs serveur (console.error), jamais le jeton.
export async function triggerWorkerDispatch(): Promise<void> {
  const token = process.env.GH_dispatch_token;
  if (!token) {
    console.error("worker dispatch: GH_dispatch_token absent");
    return;
  }
  try {
    const res = await fetch(
      "https://api.github.com/repos/myfiftytaste/myfiftytaste/actions/workflows/worker.yml/dispatches",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "myfiftytaste-web",
        },
        body: JSON.stringify({ ref: "main" }),
      },
    );
    if (!res.ok) console.error(`worker dispatch: ${res.status} ${(await res.text()).slice(0, 160)}`);
  } catch (error) {
    console.error("worker dispatch: fetch_error", error instanceof Error ? error.message : error);
  }
}
