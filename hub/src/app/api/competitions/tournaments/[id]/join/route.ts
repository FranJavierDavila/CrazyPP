import { NextResponse } from "next/server";
import {
  CompetitionError,
  defaultCompetitionStore,
} from "@/lib/competition-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json(
      { error: "Debes iniciar sesión en tu cuenta CrazyPP para inscribirte." },
      { status: 401 }
    );
  }

  try {
    const { id } = await context.params;
    const tournament = defaultCompetitionStore.joinTournament(id, {
      accountId: actor.accountId,
      handle: actor.handle,
      displayName: actor.displayName,
    });
    return NextResponse.json({ ok: true, tournament });
  } catch (err) {
    if (err instanceof CompetitionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "No se pudo completar la inscripción." },
      { status: 400 }
    );
  }
}
