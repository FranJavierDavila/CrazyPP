import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  AuthError,
  buildSessionCookieHeader,
  checkRateLimit,
  defaultAuthStore,
} from "@/lib/auth-store";

export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!checkRateLimit("register", ip, 8, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Demasiados intentos de registro." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const ua = request.headers.get("user-agent") ?? "web";
    const { account, profile, sessionToken } = defaultAuthStore.register(body, ua);

    const res = NextResponse.json(
      {
        ok: true,
        account: { id: account.id, email: account.email, role: account.role },
        profile,
      },
      { status: 201 }
    );
    res.headers.set("Set-Cookie", buildSessionCookieHeader(sessionToken));
    return res;
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Datos inválidos", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "No se pudo crear la cuenta." }, { status: 400 });
  }
}
