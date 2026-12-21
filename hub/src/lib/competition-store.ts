import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";
import {
  GLICKO2_DEFAULT_RATING,
  GLICKO2_DEFAULT_RD,
  GLICKO2_DEFAULT_VOLATILITY,
  detectMatchAnomaly,
  tierFromRating,
  updateGlicko2Match,
} from "./glicko2";
import type {
  AmbassadorRecord,
  ClubSeasonStanding,
  CompetitionOverviewPayload,
  CompetitionSeason,
  HubTournament,
  PlayerCompetitiveRating,
  TournamentMatchSlot,
  TournamentParticipant,
  VerifiedMatchRecord,
} from "./competition-types";

interface CompetitionDatabase {
  seasons: CompetitionSeason[];
  ratings: PlayerCompetitiveRating[];
  matches: VerifiedMatchRecord[];
  tournaments: HubTournament[];
  ambassadors: AmbassadorRecord[];
}

export class CompetitionError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "CompetitionError";
    this.statusCode = statusCode;
  }
}

export const CreateSeasonSchema = z.object({
  name: z.string().trim().min(3, "Nombre mínimo 3 caracteres").max(60),
  description: z.string().trim().max(240).default(""),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  activate: z.boolean().default(true),
});

export const MatchSideInputSchema = z.object({
  accountId: z.string().trim().min(1).max(80),
  handle: z.string().trim().min(2).max(32),
  displayName: z.string().trim().min(1).max(40),
  clubId: z.string().trim().max(80).optional(),
  clubTag: z.string().trim().max(8).optional(),
  clubName: z.string().trim().max(50).optional(),
  score: z.number().int().min(0).max(99),
});

export const RecordMatchSchema = z.object({
  externalMatchId: z.string().trim().max(120).optional(),
  seasonId: z.string().trim().max(80).optional(),
  tournamentId: z.string().trim().max(80).optional(),
  origin: z
    .enum(["authoritative_server", "vr_verified", "admin_recorded"])
    .default("authoritative_server"),
  engineVersion: z.string().trim().min(1).max(40).default("3.16.0-AUD18"),
  physicsVersion: z.string().trim().min(1).max(40).default("FIS7-PAL1"),
  durationSec: z.number().min(0).max(14400),
  playerA: MatchSideInputSchema,
  playerB: MatchSideInputSchema,
});

export const CreateTournamentSchema = z.object({
  name: z.string().trim().min(3, "Nombre mínimo 3 caracteres").max(70),
  description: z.string().trim().max(300).default(""),
  format: z.enum(["single_elim", "round_robin"]).default("single_elim"),
  maxParticipants: z.number().int().min(2).max(64).default(16),
  seasonId: z.string().trim().max(80).optional(),
  startsAt: z.string().datetime().optional(),
});

export const GrantAmbassadorSchema = z.object({
  handle: z.string().trim().min(2).max(32),
  displayName: z.string().trim().min(1).max(40),
  badgeTitle: z.string().trim().min(2).max(40).default("Embajador CrazyPP"),
});

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "season"
  );
}

function defaultSeedDb(): CompetitionDatabase {
  const now = new Date();
  const ends = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  return {
    seasons: [
      {
        id: "season-1",
        slug: "temporada-1-lanzamiento-vr",
        name: "Temporada 1 · Lanzamiento VR",
        description:
          "Temporada oficial inaugural de CrazyPP VR con rating Glicko-2, ligas de clubes e integridad física PAL1.",
        status: "active",
        startsAt: now.toISOString(),
        endsAt: ends.toISOString(),
        createdAt: now.toISOString(),
      },
    ],
    ratings: [],
    matches: [],
    tournaments: [],
    ambassadors: [],
  };
}

/**
 * Repositorio atómico del ecosistema competitivo (Fase 6).
 * Persistencia local en `hub/data/hub-competitions.json`, desacoplada de PAL1 y minijuegos web.
 */
export class CompetitionStore {
  private readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath =
      filePath ?? path.join(process.cwd(), "data", "hub-competitions.json");
  }

  private readDb(): CompetitionDatabase {
    if (!fs.existsSync(this.filePath)) {
      const seeded = defaultSeedDb();
      this.writeDb(seeded);
      return seeded;
    }
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<CompetitionDatabase>;
      const seeded = defaultSeedDb();
      return {
        seasons:
          Array.isArray(parsed.seasons) && parsed.seasons.length > 0
            ? parsed.seasons
            : seeded.seasons,
        ratings: Array.isArray(parsed.ratings) ? parsed.ratings : [],
        matches: Array.isArray(parsed.matches) ? parsed.matches : [],
        tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
        ambassadors: Array.isArray(parsed.ambassadors) ? parsed.ambassadors : [],
      };
    } catch {
      const seeded = defaultSeedDb();
      this.writeDb(seeded);
      return seeded;
    }
  }

  private writeDb(db: CompetitionDatabase): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  private resolveSeason(db: CompetitionDatabase, seasonId?: string): CompetitionSeason {
    if (seasonId) {
      const found = db.seasons.find((s) => s.id === seasonId);
      if (!found) throw new CompetitionError("Temporada no encontrada.", 404);
      return found;
    }
    const active = db.seasons.find((s) => s.status === "active");
    if (active) return active;
    return db.seasons[0];
  }

  private getOrCreateRating(
    db: CompetitionDatabase,
    seasonId: string,
    side: z.infer<typeof MatchSideInputSchema>
  ): PlayerCompetitiveRating {
    let existing = db.ratings.find(
      (r) => r.seasonId === seasonId && r.accountId === side.accountId
    );
    if (!existing) {
      existing = {
        seasonId,
        accountId: side.accountId,
        handle: side.handle,
        displayName: side.displayName,
        clubId: side.clubId,
        clubTag: side.clubTag,
        clubName: side.clubName,
        rating: GLICKO2_DEFAULT_RATING,
        rd: GLICKO2_DEFAULT_RD,
        volatility: GLICKO2_DEFAULT_VOLATILITY,
        tier: tierFromRating(GLICKO2_DEFAULT_RATING),
        provisional: true,
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        currentStreak: 0,
        bestRating: GLICKO2_DEFAULT_RATING,
        lastMatchAt: new Date().toISOString(),
        history: [],
      };
      db.ratings.push(existing);
    } else {
      existing.handle = side.handle;
      existing.displayName = side.displayName;
      if (side.clubId) {
        existing.clubId = side.clubId;
        existing.clubTag = side.clubTag;
        existing.clubName = side.clubName;
      }
    }
    return existing;
  }

  private applyRatingUpdate(
    db: CompetitionDatabase,
    match: VerifiedMatchRecord
  ): void {
    const ratingA = this.getOrCreateRating(db, match.seasonId, {
      accountId: match.playerA.accountId,
      handle: match.playerA.handle,
      displayName: match.playerA.displayName,
      clubId: match.playerA.clubId,
      clubTag: match.playerA.clubTag,
      clubName: match.playerA.clubName,
      score: match.playerA.score,
    });
    const ratingB = this.getOrCreateRating(db, match.seasonId, {
      accountId: match.playerB.accountId,
      handle: match.playerB.handle,
      displayName: match.playerB.displayName,
      clubId: match.playerB.clubId,
      clubTag: match.playerB.clubTag,
      clubName: match.playerB.clubName,
      score: match.playerB.score,
    });

    const aWon = match.winnerSide === "A";
    const outcome = updateGlicko2Match(
      { rating: ratingA.rating, rd: ratingA.rd, volatility: ratingA.volatility },
      { rating: ratingB.rating, rd: ratingB.rd, volatility: ratingB.volatility },
      aWon ? 1 : 0
    );

    const now = new Date().toISOString();

    match.playerA.ratingBefore = ratingA.rating;
    match.playerA.ratingAfter = outcome.playerA.rating;
    match.playerA.delta = outcome.playerA.delta;

    match.playerB.ratingBefore = ratingB.rating;
    match.playerB.ratingAfter = outcome.playerB.rating;
    match.playerB.delta = outcome.playerB.delta;

    ratingA.rating = outcome.playerA.rating;
    ratingA.rd = outcome.playerA.rd;
    ratingA.volatility = outcome.playerA.volatility;
    ratingA.tier = tierFromRating(ratingA.rating);
    ratingA.matchesPlayed += 1;
    ratingA.provisional = ratingA.matchesPlayed < 5;
    if (aWon) {
      ratingA.wins += 1;
      ratingA.currentStreak = ratingA.currentStreak >= 0 ? ratingA.currentStreak + 1 : 1;
    } else {
      ratingA.losses += 1;
      ratingA.currentStreak = ratingA.currentStreak <= 0 ? ratingA.currentStreak - 1 : -1;
    }
    ratingA.bestRating = Math.max(ratingA.bestRating, ratingA.rating);
    ratingA.lastMatchAt = now;
    ratingA.history.push({
      matchId: match.id,
      rating: ratingA.rating,
      rd: ratingA.rd,
      delta: outcome.playerA.delta,
      recordedAt: now,
    });
    if (ratingA.history.length > 50) ratingA.history = ratingA.history.slice(-50);

    ratingB.rating = outcome.playerB.rating;
    ratingB.rd = outcome.playerB.rd;
    ratingB.volatility = outcome.playerB.volatility;
    ratingB.tier = tierFromRating(ratingB.rating);
    ratingB.matchesPlayed += 1;
    ratingB.provisional = ratingB.matchesPlayed < 5;
    if (!aWon) {
      ratingB.wins += 1;
      ratingB.currentStreak = ratingB.currentStreak >= 0 ? ratingB.currentStreak + 1 : 1;
    } else {
      ratingB.losses += 1;
      ratingB.currentStreak = ratingB.currentStreak <= 0 ? ratingB.currentStreak - 1 : -1;
    }
    ratingB.bestRating = Math.max(ratingB.bestRating, ratingB.rating);
    ratingB.lastMatchAt = now;
    ratingB.history.push({
      matchId: match.id,
      rating: ratingB.rating,
      rd: ratingB.rd,
      delta: outcome.playerB.delta,
      recordedAt: now,
    });
    if (ratingB.history.length > 50) ratingB.history = ratingB.history.slice(-50);
  }

  public createSeason(input: z.input<typeof CreateSeasonSchema>): CompetitionSeason {
    const parsed = CreateSeasonSchema.parse(input);
    const db = this.readDb();
    const now = new Date();
    const startsAt = parsed.startsAt ?? now.toISOString();
    const endsAt =
      parsed.endsAt ?? new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString();

    if (parsed.activate) {
      for (const s of db.seasons) {
        if (s.status === "active") s.status = "closed";
      }
    }

    const season: CompetitionSeason = {
      id: `season-${crypto.randomBytes(4).toString("hex")}`,
      slug: `${slugify(parsed.name)}-${crypto.randomBytes(2).toString("hex")}`,
      name: parsed.name,
      description: parsed.description,
      status: parsed.activate ? "active" : "upcoming",
      startsAt,
      endsAt,
      createdAt: now.toISOString(),
    };
    db.seasons.unshift(season);
    this.writeDb(db);
    return season;
  }

  public recordVerifiedMatch(
    input: z.input<typeof RecordMatchSchema>
  ): VerifiedMatchRecord {
    const parsed = RecordMatchSchema.parse(input);
    const db = this.readDb();

    if (parsed.externalMatchId) {
      const existing = db.matches.find(
        (m) => m.externalMatchId === parsed.externalMatchId
      );
      if (existing) return existing;
    }

    const season = this.resolveSeason(db, parsed.seasonId);
    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    const recentPairMatches24h = db.matches.filter((m) => {
      if (m.verificationStatus === "voided") return false;
      const t = new Date(m.recordedAt).getTime();
      if (t < cutoff24h) return false;
      const ids = [m.playerA.accountId, m.playerB.accountId];
      return (
        ids.includes(parsed.playerA.accountId) &&
        ids.includes(parsed.playerB.accountId)
      );
    }).length;

    const anomalies = detectMatchAnomaly({
      playerAId: parsed.playerA.accountId,
      playerBId: parsed.playerB.accountId,
      scoreA: parsed.playerA.score,
      scoreB: parsed.playerB.score,
      durationSec: parsed.durationSec,
      physicsVersion: parsed.physicsVersion,
      recentPairMatches24h,
    });

    const existingA = db.ratings.find(
      (r) => r.seasonId === season.id && r.accountId === parsed.playerA.accountId
    );
    const existingB = db.ratings.find(
      (r) => r.seasonId === season.id && r.accountId === parsed.playerB.accountId
    );

    const baseRatingA = existingA?.rating ?? GLICKO2_DEFAULT_RATING;
    const baseRatingB = existingB?.rating ?? GLICKO2_DEFAULT_RATING;

    const match: VerifiedMatchRecord = {
      id: `match_${crypto.randomBytes(6).toString("hex")}`,
      externalMatchId: parsed.externalMatchId,
      seasonId: season.id,
      tournamentId: parsed.tournamentId,
      origin: parsed.origin,
      engineVersion: parsed.engineVersion,
      physicsVersion: parsed.physicsVersion,
      durationSec: parsed.durationSec,
      playerA: {
        ...parsed.playerA,
        ratingBefore: baseRatingA,
        ratingAfter: baseRatingA,
        delta: 0,
      },
      playerB: {
        ...parsed.playerB,
        ratingBefore: baseRatingB,
        ratingAfter: baseRatingB,
        delta: 0,
      },
      winnerSide: parsed.playerA.score >= parsed.playerB.score ? "A" : "B",
      verificationStatus: anomalies.length > 0 ? "flagged_review" : "verified",
      anomalyReasons: anomalies,
      recordedAt: new Date().toISOString(),
    };

    if (match.verificationStatus === "verified") {
      this.applyRatingUpdate(db, match);
    }

    db.matches.unshift(match);
    if (db.matches.length > 2000) db.matches = db.matches.slice(0, 2000);
    this.writeDb(db);
    return match;
  }

  public reviewFlaggedMatch(
    matchId: string,
    decision: "approve" | "void",
    reviewNote?: string
  ): VerifiedMatchRecord {
    const db = this.readDb();
    const match = db.matches.find((m) => m.id === matchId);
    if (!match) throw new CompetitionError("Partido no encontrado.", 404);
    if (match.verificationStatus !== "flagged_review") {
      throw new CompetitionError("Este partido ya fue revisado.", 409);
    }

    match.reviewedAt = new Date().toISOString();
    match.reviewNote = reviewNote?.trim() || undefined;

    if (decision === "approve") {
      match.verificationStatus = "verified";
      this.applyRatingUpdate(db, match);
    } else {
      match.verificationStatus = "voided";
    }

    this.writeDb(db);
    return match;
  }

  public createTournament(
    input: z.input<typeof CreateTournamentSchema>
  ): HubTournament {
    const parsed = CreateTournamentSchema.parse(input);
    const db = this.readDb();
    const season = this.resolveSeason(db, parsed.seasonId);
    const now = new Date();

    const tournament: HubTournament = {
      id: `trn_${crypto.randomBytes(5).toString("hex")}`,
      seasonId: season.id,
      name: parsed.name,
      description: parsed.description,
      format: parsed.format,
      status: "open",
      maxParticipants: parsed.maxParticipants,
      startsAt:
        parsed.startsAt ?? new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString(),
      createdAt: now.toISOString(),
      participants: [],
      brackets: [],
    };

    db.tournaments.unshift(tournament);
    this.writeDb(db);
    return tournament;
  }

  public joinTournament(
    tournamentId: string,
    actor: {
      accountId: string;
      handle: string;
      displayName: string;
      clubTag?: string;
    }
  ): HubTournament {
    const db = this.readDb();
    const tournament = db.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) throw new CompetitionError("Torneo no encontrado.", 404);
    if (tournament.status !== "open") {
      throw new CompetitionError("Las inscripciones de este torneo están cerradas.", 409);
    }
    if (tournament.participants.some((p) => p.accountId === actor.accountId)) {
      throw new CompetitionError("Ya estás inscrito en este torneo.", 409);
    }
    if (tournament.participants.length >= tournament.maxParticipants) {
      throw new CompetitionError("El torneo ha alcanzado el límite de plazas.", 409);
    }

    const currentRating = db.ratings.find(
      (r) => r.seasonId === tournament.seasonId && r.accountId === actor.accountId
    );

    const participant: TournamentParticipant = {
      accountId: actor.accountId,
      handle: actor.handle,
      displayName: actor.displayName,
      clubTag: actor.clubTag,
      seedRating: currentRating?.rating ?? GLICKO2_DEFAULT_RATING,
      joinedAt: new Date().toISOString(),
    };

    tournament.participants.push(participant);
    this.writeDb(db);
    return tournament;
  }

  public startTournament(tournamentId: string): HubTournament {
    const db = this.readDb();
    const tournament = db.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) throw new CompetitionError("Torneo no encontrado.", 404);
    if (tournament.status !== "open") {
      throw new CompetitionError("Solo se pueden iniciar torneos en estado abierto.", 409);
    }
    if (tournament.participants.length < 2) {
      throw new CompetitionError("Se necesitan al menos 2 jugadores para iniciar.", 400);
    }

    const seeded = [...tournament.participants].sort(
      (a, b) => b.seedRating - a.seedRating
    );

    const slots: TournamentMatchSlot[] = [];

    if (tournament.format === "single_elim") {
      let bracketSize = 2;
      while (bracketSize < seeded.length) bracketSize *= 2;
      const totalRounds = Math.log2(bracketSize);

      // Ronda 1 con emparejamiento 1 vs N, 2 vs N-1 y BYEs automáticos
      const r1Matches = bracketSize / 2;
      for (let i = 0; i < r1Matches; i += 1) {
        const pA = seeded[i] ?? null;
        const pB = seeded[bracketSize - 1 - i] ?? null;
        const isBye = Boolean(pA && !pB);
        slots.push({
          slotId: `r1-m${i + 1}`,
          round: 1,
          order: i + 1,
          playerAHandle: pA?.handle ?? null,
          playerBHandle: pB?.handle ?? null,
          winnerHandle: isBye ? pA!.handle : null,
          isBye,
        });
      }

      // Rondas posteriores vacías (lista para avanzar ganadores)
      for (let round = 2; round <= totalRounds; round += 1) {
        const matchCount = bracketSize / Math.pow(2, round);
        for (let m = 0; m < matchCount; m += 1) {
          slots.push({
            slotId: `r${round}-m${m + 1}`,
            round,
            order: m + 1,
            playerAHandle: null,
            playerBHandle: null,
            winnerHandle: null,
            isBye: false,
          });
        }
      }
    } else {
      // Round-robin (método del círculo)
      const list: Array<TournamentParticipant | null> = [...seeded];
      if (list.length % 2 === 1) list.push(null);
      const n = list.length;
      const rounds = n - 1;
      const half = n / 2;

      for (let r = 0; r < rounds; r += 1) {
        let order = 1;
        for (let i = 0; i < half; i += 1) {
          const a = list[i];
          const b = list[n - 1 - i];
          if (a && b) {
            slots.push({
              slotId: `rr-r${r + 1}-m${order}`,
              round: r + 1,
              order,
              playerAHandle: a.handle,
              playerBHandle: b.handle,
              winnerHandle: null,
              isBye: false,
            });
            order += 1;
          }
        }
        // Rotar todos excepto el primero
        const last = list.pop()!;
        list.splice(1, 0, last);
      }
    }

    tournament.brackets = slots;
    tournament.status = "in_progress";
    tournament.startedAt = new Date().toISOString();
    this.writeDb(db);
    return tournament;
  }

  public grantAmbassador(
    input: z.input<typeof GrantAmbassadorSchema>
  ): AmbassadorRecord {
    const parsed = GrantAmbassadorSchema.parse(input);
    const db = this.readDb();
    const normalized = parsed.handle.toLowerCase();
    const existing = db.ambassadors.find((a) => a.handle.toLowerCase() === normalized);
    if (existing) {
      existing.active = true;
      existing.badgeTitle = parsed.badgeTitle;
      existing.displayName = parsed.displayName;
      this.writeDb(db);
      return existing;
    }

    const record: AmbassadorRecord = {
      handle: normalized,
      displayName: parsed.displayName,
      referralCode: `CPP-${normalized.slice(0, 6).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString("hex")
        .toUpperCase()}`,
      badgeTitle: parsed.badgeTitle,
      invitesCount: 0,
      grantedAt: new Date().toISOString(),
      active: true,
    };
    db.ambassadors.unshift(record);
    this.writeDb(db);
    return record;
  }

  public toggleAmbassador(handle: string, active: boolean): AmbassadorRecord {
    const db = this.readDb();
    const found = db.ambassadors.find(
      (a) => a.handle.toLowerCase() === handle.toLowerCase()
    );
    if (!found) throw new CompetitionError("Embajador no encontrado.", 404);
    found.active = active;
    this.writeDb(db);
    return found;
  }

  public listAmbassadors(): AmbassadorRecord[] {
    return this.readDb().ambassadors;
  }

  public computeClubStandings(
    ratings: PlayerCompetitiveRating[]
  ): ClubSeasonStanding[] {
    const map = new Map<
      string,
      {
        clubId: string;
        clubTag: string;
        clubName: string;
        ratingSum: number;
        activePlayers: number;
        totalWins: number;
        totalMatches: number;
      }
    >();

    for (const r of ratings) {
      if (!r.clubId || !r.clubTag || !r.clubName) continue;
      const entry = map.get(r.clubId) ?? {
        clubId: r.clubId,
        clubTag: r.clubTag,
        clubName: r.clubName,
        ratingSum: 0,
        activePlayers: 0,
        totalWins: 0,
        totalMatches: 0,
      };
      entry.ratingSum += r.rating;
      entry.activePlayers += 1;
      entry.totalWins += r.wins;
      entry.totalMatches += r.matchesPlayed;
      map.set(r.clubId, entry);
    }

    return Array.from(map.values())
      .map((c) => {
        const avg = Math.round((c.ratingSum / c.activePlayers) * 10) / 10;
        const seasonPoints = Math.round(avg + c.totalWins * 12);
        return {
          clubId: c.clubId,
          clubTag: c.clubTag,
          clubName: c.clubName,
          activePlayers: c.activePlayers,
          averageRating: avg,
          totalWins: c.totalWins,
          totalMatches: c.totalMatches,
          seasonPoints,
        };
      })
      .sort((a, b) => b.seasonPoints - a.seasonPoints);
  }

  public getOverview(seasonId?: string): CompetitionOverviewPayload {
    const db = this.readDb();
    const activeSeason = this.resolveSeason(db, seasonId);
    const seasonRatings = db.ratings
      .filter((r) => r.seasonId === activeSeason.id)
      .sort((a, b) => b.rating - a.rating);

    const recentMatches = db.matches
      .filter(
        (m) =>
          m.seasonId === activeSeason.id && m.verificationStatus === "verified"
      )
      .slice(0, 20);

    const seasonTournaments = db.tournaments.filter(
      (t) => t.seasonId === activeSeason.id
    );

    return {
      activeSeason,
      seasons: db.seasons,
      leaderboard: seasonRatings.slice(0, 100),
      clubStandings: this.computeClubStandings(seasonRatings).slice(0, 50),
      tournaments: seasonTournaments,
      recentMatches,
      ambassadorsCount: db.ambassadors.filter((a) => a.active).length,
    };
  }

  public adminSnapshot() {
    const db = this.readDb();
    const activeSeason = this.resolveSeason(db);
    const verifiedMatches = db.matches.filter(
      (m) => m.verificationStatus === "verified"
    ).length;
    const flaggedMatches = db.matches.filter(
      (m) => m.verificationStatus === "flagged_review"
    );

    return {
      activeSeason,
      seasons: db.seasons,
      tournaments: db.tournaments,
      flaggedMatches,
      recentMatches: db.matches.slice(0, 40),
      ambassadors: db.ambassadors,
      summary: {
        activeSeasonName: activeSeason.name,
        rankedPlayers: db.ratings.filter((r) => r.seasonId === activeSeason.id).length,
        verifiedMatches,
        flaggedMatches: flaggedMatches.length,
        tournamentsTotal: db.tournaments.length,
        ambassadorsActive: db.ambassadors.filter((a) => a.active).length,
      },
    };
  }
}

export function isGameServerAuthorized(request: Request): boolean {
  const envSecret = process.env.GAME_SERVER_SECRET?.trim();
  if (!envSecret) return false;
  const provided = (request.headers.get("x-game-server-secret") ?? "").trim();
  if (!provided || provided.length !== envSecret.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(envSecret));
  } catch {
    return false;
  }
}

export const defaultCompetitionStore = new CompetitionStore();
