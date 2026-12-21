export const COMPETITIVE_TIERS = [
  "bronze",
  "silver",
  "gold",
  "platinum",
  "diamond",
  "master",
] as const;

export type CompetitiveTier = (typeof COMPETITIVE_TIERS)[number];

export const TIER_META: Record<
  CompetitiveTier,
  { labelEs: string; labelEn: string; minRating: number; accent: string }
> = {
  bronze: { labelEs: "Bronce", labelEn: "Bronze", minRating: 0, accent: "#cd7f32" },
  silver: { labelEs: "Plata", labelEn: "Silver", minRating: 1350, accent: "#cbd5e1" },
  gold: { labelEs: "Oro", labelEn: "Gold", minRating: 1500, accent: "#ffd257" },
  platinum: { labelEs: "Platino", labelEn: "Platinum", minRating: 1650, accent: "#38bdf8" },
  diamond: { labelEs: "Diamante", labelEn: "Diamond", minRating: 1800, accent: "#a855f7" },
  master: { labelEs: "Maestro VR", labelEn: "VR Master", minRating: 2000, accent: "#fb7185" },
};

export type SeasonStatus = "active" | "upcoming" | "closed";

export interface CompetitionSeason {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: SeasonStatus;
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

export interface RatingHistoryPoint {
  matchId: string;
  rating: number;
  rd: number;
  delta: number;
  recordedAt: string;
}

export interface PlayerCompetitiveRating {
  seasonId: string;
  accountId: string;
  handle: string;
  displayName: string;
  clubId?: string;
  clubTag?: string;
  clubName?: string;
  rating: number;
  rd: number;
  volatility: number;
  tier: CompetitiveTier;
  provisional: boolean;
  matchesPlayed: number;
  wins: number;
  losses: number;
  currentStreak: number;
  bestRating: number;
  lastMatchAt: string;
  history: RatingHistoryPoint[];
}

export type MatchVerificationStatus = "verified" | "flagged_review" | "voided";
export type MatchOrigin = "authoritative_server" | "vr_verified" | "admin_recorded";

export interface VerifiedMatchRecord {
  id: string;
  externalMatchId?: string;
  seasonId: string;
  tournamentId?: string;
  origin: MatchOrigin;
  engineVersion: string;
  physicsVersion: string;
  durationSec: number;
  playerA: {
    accountId: string;
    handle: string;
    displayName: string;
    clubId?: string;
    clubTag?: string;
    clubName?: string;
    score: number;
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
  };
  playerB: {
    accountId: string;
    handle: string;
    displayName: string;
    clubId?: string;
    clubTag?: string;
    clubName?: string;
    score: number;
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
  };
  winnerSide: "A" | "B";
  verificationStatus: MatchVerificationStatus;
  anomalyReasons: string[];
  reviewNote?: string;
  reviewedAt?: string;
  recordedAt: string;
}

export type TournamentFormat = "single_elim" | "round_robin";
export type TournamentStatus = "open" | "in_progress" | "completed" | "cancelled";

export interface TournamentParticipant {
  accountId: string;
  handle: string;
  displayName: string;
  clubTag?: string;
  seedRating: number;
  joinedAt: string;
}

export interface TournamentMatchSlot {
  slotId: string;
  round: number;
  order: number;
  playerAHandle: string | null;
  playerBHandle: string | null;
  winnerHandle: string | null;
  isBye: boolean;
  matchId?: string;
}

export interface HubTournament {
  id: string;
  seasonId: string;
  name: string;
  description: string;
  format: TournamentFormat;
  status: TournamentStatus;
  maxParticipants: number;
  startsAt: string;
  createdAt: string;
  startedAt?: string;
  participants: TournamentParticipant[];
  brackets: TournamentMatchSlot[];
}

export interface ClubSeasonStanding {
  clubId: string;
  clubTag: string;
  clubName: string;
  activePlayers: number;
  averageRating: number;
  totalWins: number;
  totalMatches: number;
  seasonPoints: number;
}

export interface AmbassadorRecord {
  handle: string;
  displayName: string;
  referralCode: string;
  badgeTitle: string;
  invitesCount: number;
  grantedAt: string;
  active: boolean;
}

export interface AnalyticsOverview {
  generatedAt: string;
  beta: {
    total: number;
    pending: number;
    invited: number;
    active: number;
  };
  accounts: {
    totalUsers: number;
    activeUsers: number;
    linkedVrProfiles: number;
  };
  clubs: {
    totalClubs: number;
    totalMemberships: number;
    openReports: number;
  };
  spectator: {
    totalReplays: number;
    totalHighlights: number;
  };
  competitions: {
    activeSeasonName: string;
    rankedPlayers: number;
    verifiedMatches: number;
    flaggedMatches: number;
    tournamentsTotal: number;
    ambassadorsActive: number;
  };
}

export interface CompetitionOverviewPayload {
  activeSeason: CompetitionSeason;
  seasons: CompetitionSeason[];
  leaderboard: PlayerCompetitiveRating[];
  clubStandings: ClubSeasonStanding[];
  tournaments: HubTournament[];
  recentMatches: VerifiedMatchRecord[];
  ambassadorsCount: number;
}
