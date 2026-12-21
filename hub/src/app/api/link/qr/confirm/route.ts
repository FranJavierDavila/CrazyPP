import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore, extractSessionToken } from "@/lib/auth-store";

export async function POST(request: Request) {
  const ctx = defaultAuthStore.getSessionContext(extractSessionToken(request));
  if (!ctx) {
    return NextResponse.json({ error: "Sesión requerida." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { code?: string; confirmed?: boolean };
    if (!body.code || body.confirmed !== true) {
      return NextResponse.json(
        { error: "Debes confirmar explícitamente la vinculación del perfil local." },
        { status: 400 }
      );
    }

    const { link, reconcile } = defaultAuthStore.confirmQrLink(ctx.account.id, body.code);
    return NextResponse.json({
      ok: true,
      link,
      syncSeq: reconcile.merged.syncSeq,
      coinsBalance: reconcile.merged.coinsBalance,
      conflictsResolved: reconcile.conflictsResolved,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error confirmando vinculación QR." }, { status: 400 });
  }
}
