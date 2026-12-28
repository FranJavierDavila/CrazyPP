import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const actor = resolveRequestActor(request);
  const invite = new URL(request.url).searchParams.get("invite") ?? undefined;
  try {
    const detail = defaultClubStore.getClubDetail(slug, actor?.accountId, invite);
    return NextResponse.json({ ok: true, detail });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error consultando club." }, { status: 400 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }
  try {
    const body = await request.json();
    const club = defaultClubStore.updateClub(slug, actor.accountId, body);
    return NextResponse.json({ ok: true, club });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Parámetros inválidos." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Error actualizando club." }, { status: 400 });
  }
}
