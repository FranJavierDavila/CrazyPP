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
    const stats = defaultBroadcastHub.ingestPoseBatch(matchId, body);
    return NextResponse.json({ ok: true, ...stats });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Payload de PoseStream inválido." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error procesando PoseStream." },
      { status: 400 }
    );
  }
}
