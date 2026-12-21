import { NextResponse } from "next/server";
import { checkRateLimit, defaultAuthStore } from "@/lib/auth-store";

export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!checkRateLimit("recover", ip, 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Demasiadas solicitudes de recuperación." }, { status: 429 });
  }

  try {
    const body = (await request.json()) as { email?: string };
    if (!body.email || typeof body.email !== "string") {
      return NextResponse.json({ error: "Email obligatorio." }, { status: 400 });
    }
    const result = defaultAuthStore.requestPasswordRecovery(body.email);
    const isDev = process.env.NODE_ENV !== "production";
    return NextResponse.json({
      ok: true,
      message:
        "Si el correo existe, hemos generado un código temporal de recuperación (válido 30 min).",
      ...(isDev && result.resetToken ? { devResetToken: result.resetToken } : {}),
    });
  } catch {
    return NextResponse.json({ error: "Error procesando solicitud." }, { status: 400 });
  }
}
