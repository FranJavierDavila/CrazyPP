import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore } from "@/lib/auth-store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { code?: string; challengeId?: string };
    const key = body.challengeId || body.code || "";
    if (!key) {
      return NextResponse.json({ error: "code o challengeId obligatorio." }, { status: 400 });
    }
    defaultAuthStore.cancelQrChallenge(key);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo cancelar el reto QR." }, { status: 400 });
  }
}
