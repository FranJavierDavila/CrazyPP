import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { defaultAuthStore } from "@/lib/auth-store";
import { defaultBetaStore, isAdminAuthorized } from "@/lib/beta-store";
import { defaultClubStore } from "@/lib/club-store";
import {
  CompetitionError,
  defaultCompetitionStore,
} from "@/lib/competition-store";
import type { AnalyticsOverview } from "@/lib/competition-types";
import { defaultReplayStore } from "@/lib/replay-store";

export async function GET(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const comp = defaultCompetitionStore.adminSnapshot();
  const betaSummary = defaultBetaStore.summary();
  const authSummary = defaultAuthStore.adminListUsers().summary;
  const clubSummary = defaultClubStore.adminListClubsAndReports().summary;
  const replays = defaultReplayStore.listReplays();
  const highlights = defaultReplayStore.listHighlights();

  const analytics: AnalyticsOverview = {
    generatedAt: new Date().toISOString(),
    beta: {
      total: betaSummary.total,
      pending: betaSummary.pending,
      invited: betaSummary.invited,
      active: betaSummary.active,
    },
    accounts: {
      totalUsers: authSummary.total,
      activeUsers: authSummary.active,
      linkedVrProfiles: authSummary.linkedProfiles,
    },
    clubs: {
      totalClubs: clubSummary.clubs ?? 0,
      totalMemberships: clubSummary.memberships ?? 0,
      openReports: clubSummary.openReports ?? 0,
    },
    spectator: {
      totalReplays: replays.length,
      totalHighlights: highlights.length,
    },
    competitions: comp.summary,
  };

  return NextResponse.json({
    ok: true,
    analytics,
    ...comp,
  });
}

export async function POST(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: "create_season" | "create_tournament" | "grant_ambassador";
      payload?: unknown;
    };

    if (body.action === "create_season") {
      const season = defaultCompetitionStore.createSeason(
        body.payload as Parameters<typeof defaultCompetitionStore.createSeason>[0]
      );
      return NextResponse.json({ ok: true, season }, { status: 201 });
    }

    if (body.action === "create_tournament") {
      const tournament = defaultCompetitionStore.createTournament(
        body.payload as Parameters<typeof defaultCompetitionStore.createTournament>[0]
      );
      return NextResponse.json({ ok: true, tournament }, { status: 201 });
    }

    if (body.action === "grant_ambassador") {
      const ambassador = defaultCompetitionStore.grantAmbassador(
        body.payload as Parameters<typeof defaultCompetitionStore.grantAmbassador>[0]
      );
      return NextResponse.json({ ok: true, ambassador }, { status: 201 });
    }

    return NextResponse.json({ error: "Acción administrativa desconocida." }, { status: 400 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Datos inválidos." },
        { status: 400 }
      );
    }
    if (err instanceof CompetitionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error en operación administrativa." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  if (!isAdminAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: "review_match" | "toggle_ambassador" | "start_tournament";
      matchId?: string;
      decision?: "approve" | "void";
      reviewNote?: string;
      handle?: string;
      active?: boolean;
      tournamentId?: string;
    };

    if (body.action === "review_match" && body.matchId && (body.decision === "approve" || body.decision === "void")) {
      const match = defaultCompetitionStore.reviewFlaggedMatch(
        body.matchId,
        body.decision,
        body.reviewNote
      );
      return NextResponse.json({ ok: true, match });
    }

    if (body.action === "toggle_ambassador" && body.handle && typeof body.active === "boolean") {
      const ambassador = defaultCompetitionStore.toggleAmbassador(
        body.handle,
        body.active
      );
      return NextResponse.json({ ok: true, ambassador });
    }

    if (body.action === "start_tournament" && body.tournamentId) {
      const tournament = defaultCompetitionStore.startTournament(body.tournamentId);
      return NextResponse.json({ ok: true, tournament });
    }

    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  } catch (err) {
    if (err instanceof CompetitionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Error actualizando competición." }, { status: 400 });
  }
}
