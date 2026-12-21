import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function GET(request: Request) {
  const actor = resolveRequestActor(request);
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const data = defaultClubStore.listClubs(actor?.accountId, q);
  return NextResponse.json({ ok: true, ...data });
}

export async function POST(request: Request) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Inicia sesión para crear un club." }, { status: 401 });
  }
  try {
    const body = await request.json();
    const club = defaultClubStore.createClub(actor, body);
    return NextResponse.json({ ok: true, club }, { status: 201 });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Datos inválidos", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "No se pudo crear el club." }, { status: 400 });
  }
}
