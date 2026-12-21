import { NextResponse } from "next/server";
import {
  buildSessionCookieHeader,
  defaultAuthStore,
  extractSessionToken,
} from "@/lib/auth-store";

export async function DELETE(request: Request) {
  const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
  if (!ctx) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { confirm?: boolean };
  if (body.confirm !== true) {
    return NextResponse.json(
      { error: "Se requiere confirmación explícita (confirm: true)." },
      { status: 400 }
    );
  }

  defaultAuthStore.deleteAccount(ctx.account.id);
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", buildSessionCookieHeader("", true));
  return res;
}
