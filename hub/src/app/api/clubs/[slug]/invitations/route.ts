import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }
  const { slug } = await context.params;
  try {
    const body = await request.json();
    const invitation = defaultClubStore.createInvitation(slug, actor.accountId, body);
    return NextResponse.json({ ok: true, invitation }, { status: 201 });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Parámetros de invitación inválidos." }, { status: 400 });
    }
    return NextResponse.json({ error: "Error creando invitación." }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }
  const { slug } = await context.params;
  try {
    const body = (await request.json()) as { invitationId?: string };
    if (!body.invitationId) {
      return NextResponse.json({ error: "invitationId obligatorio." }, { status: 400 });
    }
    defaultClubStore.revokeInvitation(slug, actor.accountId, body.invitationId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error revocando invitación." }, { status: 400 });
  }
}
