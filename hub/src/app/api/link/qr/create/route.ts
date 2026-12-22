import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { checkRateLimit, defaultAuthStore } from "@/lib/auth-store";
import { buildQrMatrix } from "@/lib/qr-matrix";

export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!checkRateLimit("qr_create", ip, 12, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Demasiados códigos QR generados. Espera unos minutos." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const origin =
      process.env.NEXT_PUBLIC_HUB_URL ||
      new URL(request.url).origin ||
      "https://crazypp.kendra.es";
    const result = defaultAuthStore.createQrChallenge(body, origin);
    const qrMatrix = buildQrMatrix(result.qrUrl);
    return NextResponse.json({ ok: true, ...result, qrMatrix }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Datos del perfil local inválidos.", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "No se pudo crear el código QR." }, { status: 400 });
  }
}
