import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAdminAuthorized } from "@/lib/beta-store";
import {
  CompetitionError,
  defaultCompetitionStore,
  isGameServerAuthorized,
} from "@/lib/competition-store";

/**
 * Ingesta de resultados competitivos VR.
 * Regla de integridad: NUNCA accesible desde el cliente web.
 * Exige `x-game-server-secret` válido o token de administración (`HUB_ADMIN_TOKEN`).
 */
export async function POST(request: Request) {
  const authorized = isGameServerAuthorized(request) || isAdminAuthorized(request);
  if (!authorized) {
    return NextResponse.json(
      {
        error:
          "Acceso denegado: solo el servidor autoritativo VR o un administrador puede registrar resultados competitivos.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const match = defaultCompetitionStore.recordVerifiedMatch(body);
    return NextResponse.json({ ok: true, match }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Payload de partido inválido." },
        { status: 400 }
      );
    }
    if (err instanceof CompetitionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "No se pudo registrar el resultado competitivo." },
      { status: 400 }
    );
  }
}
