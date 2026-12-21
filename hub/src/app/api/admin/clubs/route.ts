import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/beta-store";
import { ClubError, defaultClubStore } from "@/lib/club-store";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const data = defaultClubStore.adminListClubsAndReports();
  return NextResponse.json({ ok: true, ...data });
}

export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      reportId?: string;
      status?: "resolved" | "dismissed";
    };
    if (!body.reportId || (body.status !== "resolved" && body.status !== "dismissed")) {
      return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
    }
    const report = defaultClubStore.adminResolveReport(body.reportId, body.status);
    return NextResponse.json({ ok: true, report });
  } catch (err) {
    if (err instanceof ClubError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error actualizando reporte." }, { status: 400 });
  }
}
