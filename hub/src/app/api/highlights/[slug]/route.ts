import { NextResponse } from "next/server";
import { defaultReplayStore, ReplayError } from "@/lib/replay-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  try {
    const data = defaultReplayStore.getHighlightWithReplay(slug);
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    if (err instanceof ReplayError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error cargando highlight." }, { status: 400 });
  }
}
