import { NextResponse } from "next/server";
import { defaultClubStore } from "@/lib/club-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function GET(request: Request) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ unreadCount: 0, items: [] });
  }
  const data = defaultClubStore.listNotifications(actor.accountId);
  return NextResponse.json({ ok: true, ...data });
}

export async function PATCH(request: Request) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { ids?: string[] };
  defaultClubStore.markNotificationsRead(actor.accountId, body.ids);
  return NextResponse.json({ ok: true });
}
