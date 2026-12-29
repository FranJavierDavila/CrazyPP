import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore } from "@/lib/auth-store";
import { corsHeaders, corsPreflight } from "@/lib/cors";

const METHODS = "POST, OPTIONS";

export function OPTIONS(request: Request) {
  return corsPreflight(request, METHODS);
}

export async function POST(request: Request) {
  const headers = corsHeaders(request, METHODS);
  try {
    const body = (await request.json()) as { code?: string; challengeId?: string };
    const key = body.challengeId || body.code || "";
    if (!key) {
      return NextResponse.json({ error: "code o challengeId obligatorio." }, { status: 400, headers });
    }
    defaultAuthStore.cancelQrChallenge(key);
    return NextResponse.json({ ok: true }, { headers });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode, headers });
    }
    return NextResponse.json({ error: "No se pudo cancelar el reto QR." }, { status: 400, headers });
  }
}
