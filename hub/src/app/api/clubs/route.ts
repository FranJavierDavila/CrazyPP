import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import { defaultCompetitionStore } from "@/lib/competition-store";
import { corsHeaders, corsPreflight } from "@/lib/cors";
import { resolveRequestActor } from "@/lib/request-actor";

const METHODS = "GET, POST, OPTIONS";

export function OPTIONS(request: Request) {
  return corsPreflight(request, METHODS);
}

export async function GET(request: Request) {
  const headers = corsHeaders(request, METHODS);
  const actor = resolveRequestActor(request);
  const q = new URL(request.url).searchParams.get("q") ?? "";
  let seasonPointsByClubId: Map<string, number> | undefined;
  try {
    const standings = defaultCompetitionStore.getOverview().clubStandings;
    seasonPointsByClubId = new Map(standings.map((s) => [s.clubId, s.seasonPoints]));
  } catch {
    seasonPointsByClubId = undefined;
  }
  const data = defaultClubStore.listClubs(actor?.accountId, q, seasonPointsByClubId);
  return NextResponse.json({ ok: true, ...data }, { headers });
}

export async function POST(request: Request) {
  const headers = corsHeaders(request, METHODS);
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Inicia sesión para crear un club." }, { status: 401, headers });
  }
  try {
    const body = await request.json();
    const club = defaultClubStore.createClub(actor, body);
    return NextResponse.json({ ok: true, club }, { status: 201, headers });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode, headers });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Datos inválidos", details: err.issues },
        { status: 400, headers }
      );
    }
    return NextResponse.json({ error: "No se pudo crear el club." }, { status: 400, headers });
  }
}
