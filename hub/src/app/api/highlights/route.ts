import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { defaultReplayStore, ReplayError } from "@/lib/replay-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function GET() {
  const items = defaultReplayStore.listHighlights();
  return NextResponse.json({ ok: true, items });
}

export async function POST(request: Request) {
  const actor = resolveRequestActor(request);
  if (!actor) {
    return NextResponse.json(
      { error: "Inicia sesión para crear y compartir un highlight." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const highlight = defaultReplayStore.createHighlight(body, actor.handle);
    return NextResponse.json({ ok: true, highlight }, { status: 201 });
  } catch (err) {
    if (err instanceof ReplayError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Parámetros de highlight inválidos." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "No se pudo crear el highlight." }, { status: 400 });
  }
}
