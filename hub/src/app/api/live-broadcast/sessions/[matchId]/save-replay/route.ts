import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { defaultBroadcastHub } from "@/lib/broadcast-hub";
import { defaultReplayStore } from "@/lib/replay-store";

/**
 * Fase C — Unificación Live 3D Broadcast -> Repeticiones 3D compartibles (/replays/[id]).
 * Guarda la grabación del servidor LIVE o los frames enviados desde el estudio /live/broadcast.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const { matchId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      origin?: "vr_match" | "authoritative_server" | "ai_demo";
      playerA?: string;
      playerB?: string;
      finalScore?: [number, number];
      frames?: unknown;
      events?: unknown;
    };

    const payload =
      Array.isArray(body.frames) && body.frames.length >= 2
        ? {
            title: body.title || `Broadcast 3D · ${matchId}`,
            origin: body.origin ?? "ai_demo",
            engineVersion: "3.16.0-AUD18",
            physicsVersion: "FIS7-PAL1",
            playerA: body.playerA || "Jugador A",
            playerB: body.playerB || "Jugador B",
            finalScore: body.finalScore ?? ([0, 0] as [number, number]),
            isPublic: true,
            frames: body.frames as Parameters<
              typeof defaultReplayStore.ingestReplay
            >[0]["frames"],
            events: (Array.isArray(body.events) ? body.events : []) as Parameters<
              typeof defaultReplayStore.ingestReplay
            >[0]["events"],
          }
        : defaultBroadcastHub.exportToReplayPayload(matchId, body.title);

    const replay = defaultReplayStore.ingestReplay(payload, "live_broadcast");
    return NextResponse.json(
      {
        ok: true,
        replay,
        shareUrl: `/replays/${replay.id}`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Frames inválidos." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo guardar la repetición 3D.",
      },
      { status: 400 }
    );
  }
}
