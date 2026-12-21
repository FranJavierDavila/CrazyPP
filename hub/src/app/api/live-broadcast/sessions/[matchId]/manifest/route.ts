import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { defaultBroadcastHub } from "@/lib/broadcast-hub";
import type { BroadcastPlayerSlot } from "@/lib/broadcast-types";

export async function POST(
  request: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const { matchId } = await context.params;
    const body = (await request.json()) as {
      slot?: BroadcastPlayerSlot;
      manifest?: unknown;
    };
    const slot: BroadcastPlayerSlot = body.slot === "B" ? "B" : "A";
    const manifest = defaultBroadcastHub.upsertManifest(
      matchId,
      slot,
      (body.manifest ?? body) as Parameters<
        typeof defaultBroadcastHub.upsertManifest
      >[2]
    );
    return NextResponse.json({ ok: true, slot, manifest });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "AvatarManifest inválido." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "No se pudo registrar el AvatarManifest." },
      { status: 400 }
    );
  }
}
