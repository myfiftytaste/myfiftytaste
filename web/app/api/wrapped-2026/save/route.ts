import { NextRequest, NextResponse } from "next/server";
import { clientIp, getPool, RATE_LIMIT_MESSAGE, withinRateLimit, WRAPPED_RATE_LIMIT } from "../../../../lib/db";
import { cleanWrapped, saveWrapped } from "../../../../lib/wrapped2026Store";

// POST /api/wrapped-2026/save : enregistre le résumé du wrapped 2026 (90 jours) → 200 { id }.
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 400_000) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  let data;
  try { data = cleanWrapped(JSON.parse(raw)); } catch { data = null; }
  if (!data) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  if (!(await withinRateLimit(getPool(), `wrapped2026save|${clientIp(request)}`, WRAPPED_RATE_LIMIT))) {
    return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  }
  try {
    return NextResponse.json({ id: await saveWrapped(data) });
  } catch {
    return NextResponse.json({ error: "Enregistrement impossible pour l'instant." }, { status: 503 });
  }
}
