import { NextResponse } from "next/server";
import { defaultAuthStore, extractSessionToken } from "@/lib/auth-store";

export async function GET(request: Request) {
  const deviceToken = request.headers.get("x-device-sync-token")?.trim() ?? "";
  let accountId: string | null = null;

  if (deviceToken) {
    const resolved = defaultAuthStore.resolveAccountFromSyncToken(deviceToken);
    if (!resolved) {
      return NextResponse.json(
        { error: "Token de sincronización inválido o revocado." },
        { status: 401 }
      );
    }
    accountId = resolved.accountId;
  } else {
    const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
    if (!ctx) {
      return NextResponse.json({ error: "Autenticación requerida." }, { status: 401 });
    }
    accountId = ctx.account.id;
  }

  const state = defaultAuthStore.pullSync(accountId);
  return NextResponse.json({ ok: true, state });
}
