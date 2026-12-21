import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAdminAuthorized } from "@/lib/beta-store";
import { defaultReplayStore, ReplayError } from "@/lib/replay-store";
import { resolveRequestActor } from "@/lib/request-actor";

export async function GET(request: Request) {
  const actor = resolveRequestActor(request);
  const items = defaultReplayStore.listReplays(actor?.accountId);
  return NextResponse.json({ ok: true, items });
}

export async function POST(request: Request) {
  const actor = resolveRequestActor(request);
  const isAdmin = isAdminAuthorized(request);
  if (!actor && !isAdmin) {
    return NextResponse.json(
      { error: "Autenticación requerida para registrar una repetición." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const metadata = defaultReplayStore.ingestReplay(body, actor?.accountId);
    return NextResponse.json({ ok: true, metadata }, { status: 201 });
  } catch (err) {
    if (err instanceof ReplayError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Formato de repetición inválido." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Error guardando repetición." }, { status: 400 });
  }
}
