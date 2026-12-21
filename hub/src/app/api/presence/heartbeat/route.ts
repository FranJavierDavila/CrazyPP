import { NextResponse } from "next/server";
import { defaultClubStore } from "@/lib/club-store";
import type { PresenceStatus } from "@/lib/club-types";
import { resolveRequestActor } from "@/lib/request-actor";

export async function POST(request: Request) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Autenticación requerida." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    status?: PresenceStatus;
    clubId?: string;
  };
  const status: PresenceStatus =
    actor.clientSource === "vr"
      ? "vr"
      : body.status === "spectating" || body.status === "vr"
        ? body.status
        : "hub";

  const presence = defaultClubStore.heartbeatPresence(actor, status, body.clubId);
  return NextResponse.json({ ok: true, presence });
}
