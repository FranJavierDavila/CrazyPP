import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/beta-store";
import {
  CONTACT_STATUSES,
  defaultContactStore,
  type ContactStatus,
} from "@/lib/contact-store";
import { getHubNotifyEmail, isSmtpConfigured } from "@/lib/mailer";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return NextResponse.json({
    ok: true,
    notifyEmail: getHubNotifyEmail(),
    smtpConfigured: isSmtpConfigured(),
    summary: defaultContactStore.summary(),
    items: defaultContactStore.list(),
  });
}

export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { id?: string; status?: ContactStatus };
    if (!body.id || !body.status || !CONTACT_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
    }
    const updated = defaultContactStore.updateStatus(body.id, body.status);
    return NextResponse.json({ ok: true, item: updated });
  } catch {
    return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });
  }
}
