import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  BetaCreateSchema,
  checkBetaRateLimit,
  defaultBetaStore,
  DuplicateEmailError,
} from "@/lib/beta-store";
import { notifyBetaApplication } from "@/lib/mailer";

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ipKey = forwarded.split(",")[0]?.trim() || "local";

  if (!checkBetaRateLimit(ipKey)) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const validated = BetaCreateSchema.parse(body);
    const created = defaultBetaStore.create(validated);
    void notifyBetaApplication(created);
    return NextResponse.json(
      {
        ok: true,
        id: created.id,
        status: created.status,
        createdAt: created.createdAt,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DuplicateEmailError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Datos inválidos en la solicitud beta.",
          details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "No se pudo procesar la solicitud beta." },
      { status: 400 }
    );
  }
}
