import { NextResponse } from "next/server";
import { AuthError, defaultAuthStore } from "@/lib/auth-store";
import { isAdminAuthorized } from "@/lib/beta-store";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const data = defaultAuthStore.adminListUsers();
  return NextResponse.json({ ok: true, ...data });
}

export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      accountId?: string;
      status?: "active" | "suspended";
    };
    if (!body.accountId || (body.status !== "active" && body.status !== "suspended")) {
      return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
    }
    const updated = defaultAuthStore.adminSetUserStatus(body.accountId, body.status);
    return NextResponse.json({
      ok: true,
      account: { id: updated.id, email: updated.email, status: updated.status },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error actualizando usuario." }, { status: 400 });
  }
}
