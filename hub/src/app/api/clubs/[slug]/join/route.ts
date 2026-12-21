import { NextResponse } from "next/server";
import { ClubError, defaultClubStore } from "@/lib/club-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json(
      { error: "Debes iniciar sesión para unirte a un club." },
      { status: 401 }
    );
  }
  const { slug } = await context.params;
  try {
    const body = (await request.json().catch(() => ({}))) as {
      inviteCode?: string;
      message?: string;
    };
    const res = defaultClubStore.joinClub(
      {
        slug: slug === "_invite" ? undefined : slug,
        inviteCode: body.inviteCode,
        message: body.message,
      },
      actor
    );
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo procesar la solicitud." }, { status: 400 });
  }
}
