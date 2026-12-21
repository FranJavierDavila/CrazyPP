import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError, defaultAuthStore, extractSessionToken } from "@/lib/auth-store";

export async function PATCH(request: Request) {
  const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
  if (!ctx) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const profile = defaultAuthStore.updateProfile(ctx.account.id, body);
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Datos de perfil inválidos." }, { status: 400 });
    }
    return NextResponse.json({ error: "Error actualizando perfil." }, { status: 400 });
  }
}
