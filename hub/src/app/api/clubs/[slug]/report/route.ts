import { NextResponse } from "next/server";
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
    const body = (await request.json()) as { messageId?: string; reason?: string };
    if (!body.messageId) {
      return NextResponse.json({ error: "messageId obligatorio." }, { status: 400 });
    }
    const report = defaultClubStore.reportMessage(
      slug,
      actor,
      body.messageId,
      body.reason ?? "Contenido inapropiado"
    );
    return NextResponse.json({ ok: true, report }, { status: 201 });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo enviar el reporte." }, { status: 400 });
  }
}
