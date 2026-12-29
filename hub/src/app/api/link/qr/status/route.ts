import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore } from "@/lib/auth-store";
import { corsHeaders, corsPreflight } from "@/lib/cors";

const METHODS = "GET, OPTIONS";

export function OPTIONS(request: Request) {
  return corsPreflight(request, METHODS);
}

export async function GET(request: Request) {
  const headers = corsHeaders(request, METHODS);
  const challengeId = new URL(request.url).searchParams.get("challengeId") ?? "";
  if (!challengeId) {
    return NextResponse.json({ error: "challengeId obligatorio." }, { status: 400, headers });
  }

  try {
    const status = defaultAuthStore.getQrChallengeStatus(challengeId);
    return NextResponse.json({ ok: true, ...status }, { headers });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode, headers });
    }
    return NextResponse.json({ error: "Error consultando estado QR." }, { status: 400, headers });
  }
}
