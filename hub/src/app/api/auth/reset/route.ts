import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore } from "@/lib/auth-store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { token?: string; newPassword?: string };
    if (!body.token || !body.newPassword) {
      return NextResponse.json(
        { error: "Token y nueva contraseña obligatorios." },
        { status: 400 }
      );
    }
    defaultAuthStore.resetPassword(body.token, body.newPassword);
    return NextResponse.json({
      ok: true,
      message: "Contraseña actualizada. Inicia sesión con tus nuevas credenciales.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "No se pudo restablecer la contraseña." }, { status: 400 });
  }
}
