import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore, extractSessionToken } from "@/lib/auth-store";

export async function POST(request: Request) {
  const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
  if (!ctx) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { linkId?: string };
    if (!body.linkId) {
      return NextResponse.json({ error: "linkId obligatorio." }, { status: 400 });
    }
    defaultAuthStore.unlinkProfile(ctx.account.id, body.linkId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo desvincular el perfil." }, { status: 400 });
  }
}
