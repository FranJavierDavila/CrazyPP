import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAdminAuthorized } from "@/lib/beta-store";
import {
  CompetitionError,
  defaultCompetitionStore,
} from "@/lib/competition-store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const seasonId = url.searchParams.get("seasonId") || undefined;
  const overview = defaultCompetitionStore.getOverview(seasonId);
  return NextResponse.json({
    ok: true,
    seasonId: overview.activeSeason.id,
    tournaments: overview.tournaments,
  });
}

export async function POST(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = await request.json();
    const tournament = defaultCompetitionStore.createTournament(body);
    return NextResponse.json({ ok: true, tournament }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Datos de torneo inválidos." },
        { status: 400 }
      );
    }
    if (err instanceof CompetitionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "No se pudo crear el torneo." },
      { status: 400 }
    );
  }
}
