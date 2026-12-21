import { NextResponse } from "next/server";
import { defaultBroadcastHub } from "@/lib/broadcast-hub";

export async function GET(
  _request: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  const session =
    defaultBroadcastHub.getSnapshot(matchId) ??
    defaultBroadcastHub.createOrGetSession(matchId);
  return NextResponse.json({ ok: true, session });
}
