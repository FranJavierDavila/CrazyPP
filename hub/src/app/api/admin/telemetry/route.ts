import { NextResponse } from "next/server";
import { defaultBetaStore, isAdminAuthorized } from "@/lib/beta-store";
import { defaultContactStore } from "@/lib/contact-store";
import { defaultAuthStore } from "@/lib/auth-store";
import { defaultClubStore } from "@/lib/club-store";
import { defaultReplayStore } from "@/lib/replay-store";
import { defaultBroadcastHub } from "@/lib/broadcast-hub";
import { defaultTelemetryStore } from "@/lib/telemetry-store";
import { fetchServerMetrics } from "@/lib/server-metrics";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const url = new URL(request.url);
  const daysParam = Number(url.searchParams.get("days") || "30");
  const days = daysParam === 7 || daysParam === 90 ? daysParam : 30;
  const playerParam = url.searchParams.get("player")?.trim();

  if (playerParam) {
    const detail = defaultTelemetryStore.getPlayerDetail(playerParam);
    if (!detail) {
      return NextResponse.json({ error: "Jugador no encontrado en telemetría." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, playerDetail: detail });
  }

  const [telemetry, serverMetrics] = await Promise.all([
    Promise.resolve(defaultTelemetryStore.getDashboard(days)),
    fetchServerMetrics(),
  ]);

  const beta = defaultBetaStore.summary();
  const contact = defaultContactStore.summary();
  const users = defaultAuthStore.adminListUsers().summary;
  const clubs = defaultClubStore.adminListClubsAndReports().summary;
  const replaysCount = defaultReplayStore.listReplays().length;
  const highlightsCount = defaultReplayStore.listHighlights().length;
  const liveSessions = defaultBroadcastHub.listSessions();
  const questBenchmarks = liveSessions.flatMap((s) => s.benchmarks ?? []).slice(0, 20);

  return NextResponse.json({
    ok: true,
    days,
    telemetry,
    serverMetrics,
    funnel: {
      betaTotal: beta.total ?? 0,
      betaActive: beta.active ?? 0,
      contactTotal: contact.total ?? 0,
      contactNew: contact.new ?? 0,
      accountsTotal: users.total,
      accountsActive: users.active,
      linkedVrProfiles: users.linkedProfiles,
      clubsTotal: clubs.clubs,
      clubMemberships: clubs.memberships,
      openReports: clubs.openReports,
      replaysCount,
      highlightsCount,
      liveBroadcastRooms: liveSessions.length,
    },
    questBenchmarks,
  });
}

export async function POST(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      workerUrl?: string;
      workerKey?: string;
    };

    if (body.action === "purge") {
      defaultTelemetryStore.purge();
      return NextResponse.json({ ok: true, purged: true });
    }

    if (body.action === "import_worker") {
      const workerUrl = (
        body.workerUrl?.trim() || "https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele"
      ).replace(/\/+$/, "");
      const workerKey = body.workerKey?.trim();
      if (!workerKey) {
        return NextResponse.json(
          { error: "Debes proporcionar la clave de lectura del Worker." },
          { status: 400 }
        );
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(workerUrl);
        if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
          throw new Error("invalid_protocol");
        }
      } catch {
        return NextResponse.json({ error: "URL del Worker inválida." }, { status: 400 });
      }

      const fetchUrl = `${parsedUrl.toString()}?eventos=1000`;
      const res = await fetch(fetchUrl, {
        headers: {
          "X-Tele-Key": workerKey,
          Authorization: `Bearer ${workerKey}`,
        },
        cache: "no-store",
      });

      if (!res.ok) {
        return NextResponse.json(
          { error: `El Worker respondió HTTP ${res.status}. Revisa la clave.` },
          { status: 502 }
        );
      }

      const data = (await res.json()) as { eventos?: unknown[]; events?: unknown[] } | unknown[];
      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data.eventos)
          ? data.eventos
          : Array.isArray(data.events)
            ? data.events
            : [];

      const result = defaultTelemetryStore.importEventsDeduplicated(rawList);
      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando acción." },
      { status: 500 }
    );
  }
}
