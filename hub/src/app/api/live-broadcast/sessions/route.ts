import { NextResponse } from "next/server";
import { defaultBroadcastHub } from "@/lib/broadcast-hub";

export async function GET() {
  return NextResponse.json({
    ok: true,
    sessions: defaultBroadcastHub.listSessions(),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      matchId?: string;
      title?: string;
    };
    const session = defaultBroadcastHub.createOrGetSession(
      body.matchId,
      body.title
    );
    return NextResponse.json({ ok: true, session }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo crear la sala LIVE." },
      { status: 400 }
    );
  }
}
