import { NextResponse } from "next/server";
import { defaultAuthStore } from "@/lib/auth-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ handle: string }> }
) {
  const { handle } = await context.params;
  const pub = defaultAuthStore.getPublicProfile(handle);
  if (!pub) {
    return NextResponse.json({ error: "Jugador no encontrado." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, player: pub });
}
