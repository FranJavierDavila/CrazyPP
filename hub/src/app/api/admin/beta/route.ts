import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  BETA_STATUSES,
  BetaPatchSchema,
  type BetaStatus,
  defaultBetaStore,
  isAdminAuthorized,
  NotFoundError,
} from "@/lib/beta-store";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const url = new URL(request.url);
  const statusParam = url.searchParams.get("status") ?? "";
  const statusFilter = (BETA_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as BetaStatus)
    : undefined;
  const format = url.searchParams.get("format");

  const items = defaultBetaStore.list(statusFilter);
  if (format === "csv") {
    const csv = defaultBetaStore.toCsv(items);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="crazypp-beta-applications.csv"',
      },
    });
  }

  return NextResponse.json({
    ok: true,
    summary: defaultBetaStore.summary(),
    items,
  });
}

export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = BetaPatchSchema.parse(body);
    const updated = defaultBetaStore.update(parsed);
    return NextResponse.json({ ok: true, item: updated });
  } catch (err) {
    if (err instanceof NotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Parámetros inválidos", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Error actualizando solicitud" }, { status: 400 });
  }
}
