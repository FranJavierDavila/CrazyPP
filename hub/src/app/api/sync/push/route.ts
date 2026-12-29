import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { defaultAuthStore, extractSessionToken } from "@/lib/auth-store";
import { corsHeaders, corsPreflight } from "@/lib/cors";

const METHODS = "POST, OPTIONS";

export function OPTIONS(request: Request) {
  return corsPreflight(request, METHODS);
}

export async function POST(request: Request) {
  const headers = corsHeaders(request, METHODS);
  const deviceToken = request.headers.get("x-device-sync-token")?.trim() ?? "";
  let accountId: string | null = null;
  let linkId: string | undefined;
  let source: "vr" | "web" = "web";

  if (deviceToken) {
    const resolved = defaultAuthStore.resolveAccountFromSyncToken(deviceToken);
    if (!resolved) {
      return NextResponse.json(
        { error: "Token de sincronización de dispositivo inválido o revocado." },
        { status: 401, headers }
      );
    }
    accountId = resolved.accountId;
    linkId = resolved.linkId;
    source = "vr";
  } else {
    const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
    if (!ctx) {
      return NextResponse.json({ error: "Autenticación requerida." }, { status: 401, headers });
    }
    accountId = ctx.account.id;
  }

  try {
    const body = await request.json();
    const result = defaultAuthStore.pushSync(accountId, body, source, linkId);
    return NextResponse.json(
      {
        ok: true,
        syncSeq: result.merged.syncSeq,
        coinsBalance: result.merged.coinsBalance,
        rejectedLocalOnlyKeys: result.rejectedLocalOnlyKeys,
        appliedLedgerCount: result.appliedLedgerCount,
        skippedDuplicateLedgerCount: result.skippedDuplicateLedgerCount,
        appliedMatchDeltaCount: result.appliedMatchDeltaCount,
        conflictsResolved: result.conflictsResolved,
        state: result.merged,
      },
      { headers }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Payload de sincronización inválido.", details: err.issues },
        { status: 400, headers }
      );
    }
    return NextResponse.json({ error: "Error procesando sincronización." }, { status: 400, headers });
  }
}
