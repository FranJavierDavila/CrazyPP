import { NextResponse } from "next/server";
import { defaultTelemetryStore } from "@/lib/telemetry-store";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function getRateKey(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for") || "";
  const first = fwd.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "local";
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: "crazypp-hub-telemetry",
      totalEvents: defaultTelemetryStore.countEvents(),
      ts: Date.now(),
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  const rateKey = getRateKey(request);
  if (!defaultTelemetryStore.checkRateLimit(rateKey, 120)) {
    return NextResponse.json(
      { ok: false, error: "Límite de frecuencia alcanzado." },
      { status: 429, headers: CORS_HEADERS }
    );
  }

  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > 256 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Carga vacía o demasiado grande." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const payload: unknown = JSON.parse(rawText);
    const { accepted, dropped } = defaultTelemetryStore.ingestPayload(payload);

    return NextResponse.json(
      { ok: true, accepted, dropped },
      { status: accepted > 0 ? 201 : 200, headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "JSON inválido en el lote de telemetría." },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
