import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore, extractSessionToken } from "@/lib/auth-store";

export async function GET(request: Request) {
  const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
  if (!ctx) {
    return NextResponse.json(
      { error: "Inicia sesión para inspeccionar el código QR." },
      { status: 401 }
    );
  }

  const code = new URL(request.url).searchParams.get("code") ?? "";
  if (!code) {
    return NextResponse.json({ error: "Código QR obligatorio." }, { status: 400 });
  }

  try {
    const preview = defaultAuthStore.inspectQrCode(code);
    return NextResponse.json({ ok: true, preview });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo validar el código QR." }, { status: 400 });
  }
}
