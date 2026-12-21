import { NextResponse } from "next/server";
import {
  CompetitionError,
  defaultCompetitionStore,
} from "@/lib/competition-store";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const seasonId = url.searchParams.get("seasonId") || undefined;
    const overview = defaultCompetitionStore.getOverview(seasonId);
    return NextResponse.json({ ok: true, ...overview });
  } catch (err) {
    if (err instanceof CompetitionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Error cargando competiciones." },
      { status: 500 }
    );
  }
}
