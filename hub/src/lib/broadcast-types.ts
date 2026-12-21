export type BroadcastPlayerSlot = "A" | "B";

export const BROADCAST_ANIM_STATES = [
  "idle",
  "ready",
  "forehand",
  "backhand",
  "serve",
  "smash",
  "recovery",
  "celebrate",
] as const;

export type BroadcastAnimState = (typeof BROADCAST_ANIM_STATES)[number];

export type BroadcastCameraMode = "lateral" | "top" | "follow" | "replay";

export type BroadcastDisplayProfile = "desktop" | "mobile" | "event" | "replay";

export interface AvatarAccessorySpec {
  id: string;
  bone: string;
  modelUrl?: string;
  colorHex?: string;
}

export interface AvatarManifest {
  manifestVersion: "1.0";
  playerId: string;
  displayName: string;
  clubTag?: string;
  countryIso2?: string;
  avatarId: string;
  avatarVersion: string;
  bodyVariant: "male" | "female" | "droid";
  rigVersion: "mixamo-65-v1";
  heightM: number;
  handedness: "right" | "left";
  outfit: {
    primaryHex: string;
    secondaryHex: string;
    accentHex: string;
    jerseyLabel?: string;
  };
  accessories: AvatarAccessorySpec[];
  paddle: {
    skinId: string;
    modelUrl: string;
    rubberHex: string;
    edgeHex: string;
    gripHex: string;
  };
  badges: {
    avatar2dId?: string;
    frameId?: string;
    insigniaIds: string[];
  };
  assets: {
    modelUrl: string;
    fallbackAvatarId: "basico" | "female" | "maquina";
  };
  updatedAt: string;
}

/**
 * Transformación compacta de 7 números: [px, py, pz, qx, qy, qz, qw]
 * en espacio canónico centrado en la mesa (centro = (0, 0.76, 0)).
 */
export type PoseTransform7 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/**
 * Bitmask de estado de seguimiento (flags):
 * 1 = HMD tracked, 2 = Left hand tracked, 4 = Right hand tracked,
 * 8 = Paddle in left hand, 16 = Mega paddle active
 */
export interface CompactPlayerPose {
  slot: BroadcastPlayerSlot;
  seq: number;
  gameTimeMs: number;
  serverTimeMs?: number;
  flags: number;
  root?: [number, number, number, number]; // [x, y, z, yawRad]
  head: PoseTransform7;
  leftHand: PoseTransform7;
  rightHand: PoseTransform7;
  paddle: PoseTransform7;
  animState: BroadcastAnimState;
}

export interface BroadcastBallState {
  seq: number;
  gameTimeMs: number;
  p: [number, number, number];
  v: [number, number, number];
  spin?: [number, number, number];
  state: "serve" | "rally" | "point" | "over";
}

export interface BroadcastSportEvent {
  eventId: string;
  gameTimeMs: number;
  type: "hit" | "bounce" | "net" | "point" | "serve" | "match_end";
  slot?: BroadcastPlayerSlot;
  side?: "A" | "B";
  speedKmh?: number;
  score?: [number, number];
  rally?: number;
  pos?: [number, number, number];
}

export interface QuestBenchmarkReport {
  matchId: string;
  slot: BroadcastPlayerSlot;
  mode: "off" | "pose_only" | "pose_and_sport";
  durationSec: number;
  fpsAvg: number;
  fpsMin: number;
  xrCpuWorkMsAvg: number;
  serializeUsAvg: number;
  serializeUsP95: number;
  heapUsedMb: number;
  bandwidthKbps: number;
  sentFrames: number;
  droppedFrames: number;
  recordedAt: string;
}

export interface BroadcastSessionSnapshot {
  matchId: string;
  title: string;
  status: "live" | "waiting" | "ended";
  createdAt: string;
  updatedAt: string;
  viewerCount: number;
  manifests: Partial<Record<BroadcastPlayerSlot, AvatarManifest>>;
  latestPoses: Partial<Record<BroadcastPlayerSlot, CompactPlayerPose>>;
  ball: BroadcastBallState | null;
  score: [number, number];
  games: [number, number];
  serverSlot: BroadcastPlayerSlot;
  rally: number;
  recentEvents: BroadcastSportEvent[];
  benchmarks: QuestBenchmarkReport[];
}

export interface BroadcastFrameMessage {
  serverTimeMs: number;
  poses: CompactPlayerPose[];
  ball?: BroadcastBallState;
  score?: [number, number];
  games?: [number, number];
  serverSlot?: BroadcastPlayerSlot;
  rally?: number;
  events: BroadcastSportEvent[];
}

export interface AvatarCatalogEntry {
  id: AvatarCatalogId;
  label: string;
  bodyVariant: "male" | "female" | "droid";
  heightM: number;
  targetSpanY: number;
  baseY: number;
  modelUrl: string;
}

export type AvatarCatalogId =
  | "basico"
  | "female"
  | "maquina"
  | "clown"
  | "wizard"
  | "astro"
  | "forajido";

export const AVATAR_CATALOG_HUB: Record<AvatarCatalogId, AvatarCatalogEntry> = {
  basico: {
    id: "basico",
    label: "Básico (Masculino)",
    bodyVariant: "male",
    heightM: 1.78,
    targetSpanY: 1.78,
    baseY: 0,
    modelUrl: "/assets/avatars/basico.glb",
  },
  female: {
    id: "female",
    label: "Femenino",
    bodyVariant: "female",
    heightM: 1.68,
    targetSpanY: 1.68,
    baseY: 0,
    modelUrl: "/assets/avatars/b_female.glb",
  },
  maquina: {
    id: "maquina",
    label: "Máquina (Droide)",
    bodyVariant: "droid",
    heightM: 1.78,
    targetSpanY: 1.22,
    baseY: 0.54,
    modelUrl: "/assets/models/maquina_hub.glb",
  },
  clown: {
    id: "clown",
    label: "Clown (Campeonato)",
    bodyVariant: "male",
    heightM: 1.78,
    targetSpanY: 1.38,
    baseY: 0.4,
    modelUrl: "/assets/avatars/clown_hub.glb",
  },
  wizard: {
    id: "wizard",
    label: "Wizard (Mago)",
    bodyVariant: "male",
    heightM: 1.8,
    targetSpanY: 1.4,
    baseY: 0.4,
    modelUrl: "/assets/avatars/wizard_hub.glb",
  },
  astro: {
    id: "astro",
    label: "Astro (Órbita)",
    bodyVariant: "droid",
    heightM: 1.78,
    targetSpanY: 1.22,
    baseY: 0.54,
    modelUrl: "/assets/avatars/astro_hub.glb",
  },
  forajido: {
    id: "forajido",
    label: "Forajido (Oeste)",
    bodyVariant: "droid",
    heightM: 1.78,
    targetSpanY: 1.22,
    baseY: 0.54,
    modelUrl: "/assets/avatars/forajido_hub.glb",
  },
};

export const PADDLE_SKIN_STYLES: Record<
  string,
  {
    label: string;
    rubberHex: string;
    edgeHex: string;
    gripHex: string;
    modelUrl: string;
  }
> = {
  clasica: {
    label: "Clásica",
    rubberHex: "#d9383a",
    edgeHex: "#f5f5f4",
    gripHex: "#a16207",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  fuego: {
    label: "Fuego",
    rubberHex: "#ef4444",
    edgeHex: "#f97316",
    gripHex: "#7c2d12",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  hielo: {
    label: "Hielo",
    rubberHex: "#38bdf8",
    edgeHex: "#bae6fd",
    gripHex: "#0c4a6e",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  oro: {
    label: "Oro",
    rubberHex: "#eab308",
    edgeHex: "#fef08a",
    gripHex: "#713f12",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  arcoiris: {
    label: "Arcoíris",
    rubberHex: "#ec4899",
    edgeHex: "#a855f7",
    gripHex: "#1e1b4b",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  carbon: {
    label: "Pro Carbon",
    rubberHex: "#18181b",
    edgeHex: "#35e0ff",
    gripHex: "#27272a",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  neon: {
    label: "Neón",
    rubberHex: "#22d3ee",
    edgeHex: "#f43f5e",
    gripHex: "#0f172a",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  fantasma: {
    label: "Fantasma",
    rubberHex: "#cbd5e1",
    edgeHex: "#67e8f9",
    gripHex: "#334155",
    modelUrl: "/assets/models/pala_pro.glb",
  },
  campeon: {
    label: "Campeón",
    rubberHex: "#ffd257",
    edgeHex: "#35e0ff",
    gripHex: "#172554",
    modelUrl: "/assets/models/pala_pro.glb",
  },
};

export function createDefaultManifest(
  slot: BroadcastPlayerSlot,
  avatarKey: AvatarCatalogId = slot === "A" ? "basico" : "female",
  paddleSkinId = slot === "A" ? "fuego" : "carbon"
): AvatarManifest {
  const av = AVATAR_CATALOG_HUB[avatarKey] ?? AVATAR_CATALOG_HUB.basico;
  const pad = PADDLE_SKIN_STYLES[paddleSkinId] ?? PADDLE_SKIN_STYLES.clasica;
  return {
    manifestVersion: "1.0",
    playerId: slot === "A" ? "quest_player_a" : "quest_player_b",
    displayName: slot === "A" ? "Jugador A (Quest)" : "Jugador B (Quest)",
    clubTag: slot === "A" ? "SPIN" : "PRO",
    countryIso2: "ES",
    avatarId: av.id,
    avatarVersion: "1.0",
    bodyVariant: av.bodyVariant,
    rigVersion: "mixamo-65-v1",
    heightM: av.heightM,
    handedness: "right",
    outfit: {
      primaryHex: slot === "A" ? "#1d4ed8" : "#be123c",
      secondaryHex: "#0f172a",
      accentHex: slot === "A" ? "#35e0ff" : "#ffd257",
    },
    accessories: [],
    paddle: {
      skinId: paddleSkinId,
      modelUrl: pad.modelUrl,
      rubberHex: pad.rubberHex,
      edgeHex: pad.edgeHex,
      gripHex: pad.gripHex,
    },
    badges: {
      avatar2dId: slot === "A" ? "b0" : "b3",
      frameId: slot === "A" ? "m4" : "m8",
      insigniaIds: ["primera"],
    },
    assets: {
      modelUrl: av.modelUrl,
      fallbackAvatarId: "basico",
    },
    updatedAt: new Date().toISOString(),
  };
}
