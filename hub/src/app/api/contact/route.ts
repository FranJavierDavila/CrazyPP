import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  ContactCreateSchema,
  checkContactRateLimit,
  defaultContactStore,
} from "@/lib/contact-store";
import { getHubContactEmail, notifyContactMessage } from "@/lib/mailer";

export async function GET() {
  return NextResponse.json({
    ok: true,
    contactEmail: getHubContactEmail(),
  });
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ipKey = forwarded.split(",")[0]?.trim() || "local";

  if (!checkContactRateLimit(ipKey)) {
    return NextResponse.json(
      { error: "Demasiados envíos recientes. Espera unos minutos." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const validated = ContactCreateSchema.parse(body);
    const created = defaultContactStore.create(validated);
    void notifyContactMessage(created);

    return NextResponse.json(
      {
        ok: true,
        id: created.id,
        createdAt: created.createdAt,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Datos de contacto inválidos." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "No se pudo enviar el mensaje." },
      { status: 400 }
    );
  }
}
