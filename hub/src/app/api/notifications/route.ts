import { NextResponse } from "next/server";
import { defaultClubStore } from "@/lib/club-store";
import { corsHeaders, corsPreflight } from "@/lib/cors";
import { resolveRequestActor } from "@/lib/request-actor";

const METHODS = "GET, PATCH, OPTIONS";

export function OPTIONS(request: Request) {
  return corsPreflight(request, METHODS);
}

export async function GET(request: Request) {
  const headers = corsHeaders(request, METHODS);
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ unreadCount: 0, items: [] }, { headers });
  }
  const data = defaultClubStore.listNotifications(actor.accountId);
  return NextResponse.json({ ok: true, ...data }, { headers });
}

export async function PATCH(request: Request) {
  const headers = corsHeaders(request, METHODS);
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401, headers });
  }
  const body = (await request.json().catch(() => ({}))) as { ids?: string[] };
  defaultClubStore.markNotificationsRead(actor.accountId, body.ids);
  return NextResponse.json({ ok: true }, { headers });
}
