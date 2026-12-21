import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/beta-store";
import {
  CompetitionError,
  defaultCompetitionStore,
} from "@/lib/competition-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const tournament = defaultCompetitionStore.startTournament(id);
    return NextResponse.json({ ok: true, tournament });
  } catch (err) {
    if (err instanceof CompetitionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "No se pudo iniciar el torneo." },
      { status: 400 }
    );
  }
}
