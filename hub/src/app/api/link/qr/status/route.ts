import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore } from "@/lib/auth-store";

export async function GET(request: Request) {
  const challengeId = new URL(request.url).searchParams.get("challengeId") ?? "";
  if (!challengeId) {
    return NextResponse.json({ error: "challengeId obligatorio." }, { status: 400 });
  }

  try {
    const status = defaultAuthStore.getQrChallengeStatus(challengeId);
    return NextResponse.json({ ok: true, ...status });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error consultando estado QR." }, { status: 400 });
  }
}
