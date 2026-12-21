import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { defaultBroadcastHub } from "@/lib/broadcast-hub";

export async function POST(
  request: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const { matchId } = await context.params;
    const body = await request.json();
    const report = defaultBroadcastHub.recordBenchmark(matchId, body);
    return NextResponse.json({ ok: true, report }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Informe de benchmark inválido." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "No se pudo registrar el benchmark." },
      { status: 400 }
    );
  }
}
