export type ReplayOrigin = "vr_match" | "authoritative_server" | "ai_demo";

export type HighlightCategory =
  | "rally"
  | "smash"
  | "match_point"
  | "serve"
  | "skill";

/**
 * Tupla compacta de 10 números por frame para minimizar tamaño y acelerar decodificación:
 * [tMs, ballX, ballY, ballZ, p1X, p1Y, p1Z, p2X, p2Y, p2Z]
 */
export type ReplayFrame = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface ReplayEvent {
  tMs: number;
  type: "hit" | "bounce" | "net" | "point" | "serve" | "match_end";
  who?: "A" | "B";
  side?: "A" | "B";
  speedKmh?: number;
  score?: [number, number];
  rally?: number;
  pos?: [number, number, number];
}

export interface ReplayMetadata {
  id: string;
  slug: string;
  title: string;
  origin: ReplayOrigin;
  engineVersion: string;
  physicsVersion: string;
  playerA: string;
  playerB: string;
  finalScore: [number, number];
  durationMs: number;
  frameCount: number;
  bestRally: number;
  maxSpeedKmh: number;
  isPublic: boolean;
  ownerAccountId?: string;
  sizeBytes: number;
  views: number;
  createdAt: string;
}

export interface ReplayPayload {
  metadata: ReplayMetadata;
  frames: ReplayFrame[];
  events: ReplayEvent[];
}

export interface HighlightRecord {
  id: string;
  slug: string;
  replayId: string;
  replaySlug: string;
  origin: ReplayOrigin;
  title: string;
  category: HighlightCategory;
  playerA: string;
  playerB: string;
  startMs: number;
  endMs: number;
  createdByHandle: string;
  views: number;
  createdAt: string;
}

export interface SampledReplayState {
  tMs: number;
  ball: [number, number, number];
  paddleA: [number, number, number];
  paddleB: [number, number, number];
  score: [number, number];
  rally: number;
  speedKmh: number;
  recentBounce: { pos: [number, number, number]; ageMs: number } | null;
  lastEventLabel: string;
}
