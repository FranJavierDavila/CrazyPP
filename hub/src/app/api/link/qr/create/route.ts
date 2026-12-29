import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { checkRateLimit, defaultAuthStore } from "@/lib/auth-store";
import { corsHeaders, corsPreflight } from "@/lib/cors";
import { buildQrMatrix } from "@/lib/qr-matrix";

const METHODS = "POST, OPTIONS";

export function OPTIONS(request: Request) {
  return corsPreflight(request, METHODS);
}

export async function POST(request: Request) {
  const headers = corsHeaders(request, METHODS);
  const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!checkRateLimit("qr_create", ip, 12, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Demasiados códigos QR generados. Espera unos minutos." },
      { status: 429, headers }
    );
  }

  try {
    const body = await request.json();
    const fwdHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const fwdProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const reqUrlOrigin = new URL(request.url).origin;
    const isLocalReq = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(reqUrlOrigin);
    const origin =
      process.env.NEXT_PUBLIC_HUB_URL ||
      (fwdHost ? `${fwdProto}://${fwdHost}` : isLocalReq ? "https://crazypp.kendra.es" : reqUrlOrigin) ||
      "https://crazypp.kendra.es";
    const result = defaultAuthStore.createQrChallenge(body, origin);
    const qrMatrix = buildQrMatrix(result.qrUrl);
    return NextResponse.json({ ok: true, ...result, qrMatrix }, { status: 201, headers });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Datos del perfil local inválidos.", details: err.issues },
        { status: 400, headers }
      );
    }
    return NextResponse.json({ error: "No se pudo crear el código QR." }, { status: 400, headers });
  }
}
