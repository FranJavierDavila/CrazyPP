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
    defaultClubStore.leaveClub(slug, actor.accountId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error abandonando el club." }, { status: 400 });
  }
}
