import { NextResponse } from "next/server";
import { defaultReplayStore, ReplayError } from "@/lib/replay-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actor = resolveRequestActor(request);
  try {
    const replay = defaultReplayStore.getReplay(id, actor?.accountId);
    return NextResponse.json({ ok: true, replay });
  } catch (err) {
    if (err instanceof ReplayError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error cargando repetición." }, { status: 400 });
  }
}
