import type { ClubDivision } from "./club-types";

export type HubExecutorKind = "HUMAN" | "WILDCARD_BOT" | "SUBSTITUTE_BOT";

export interface HubBuildingSpec {
  slotIndex: number;
  modelKey: string;
  isHq: boolean;
  maxHp: number;
  points: number;
  distanceFactor: number;
  variant?: string;
  auraValue: number;
}

/**
 * Self-contained Hub mirror of config/campaign/v1.2.0/divisions/div_5..1.json.
 * ZERO Node.js runtime imports (safe for Next.js client bundles & WebXR).
 */
const DIV_5_BASE: HubBuildingSpec[] = [
  { slotIndex: 0, modelKey: "TorreBastion", isHq: true, maxHp: 1000, points: 300, distanceFactor: 1.2, auraValue: 0 },
  { slotIndex: 1, modelKey: "TorreVigilancia", isHq: false, maxHp: 700, points: 180, distanceFactor: 1.0, auraValue: 0 },
  { slotIndex: 2, modelKey: "Cuartel", isHq: false, maxHp: 650, points: 160, distanceFactor: 0.9, auraValue: 0 },
  { slotIndex: 3, modelKey: "Taller", isHq: false, maxHp: 600, points: 150, distanceFactor: 0.85, auraValue: 0 },
  { slotIndex: 4, modelKey: "Almacen", isHq: false, maxHp: 550, points: 140, distanceFactor: 0.8, auraValue: 0 },
  { slotIndex: 5, modelKey: "PuertaFortificada", isHq: false, maxHp: 750, points: 200, distanceFactor: 0.75, auraValue: 0 },
];

export function getHubDivisionBuildings(division: ClubDivision): HubBuildingSpec[] {
  const list = DIV_5_BASE.map((b) => ({ ...b }));
  if (division <= 4) {
    list[0].maxHp = 1200;
    list[0].points = 340;
    list.push({
      slotIndex: 6,
      modelKey: "MurallaExterior",
      isHq: false,
      maxHp: 650,
      points: 160,
      distanceFactor: 0.85,
      variant: "FRONT_SCREEN",
      auraValue: 0.03,
    });
  }
  if (division <= 3) {
    list[5].maxHp = 850;
    list[5].points = 220;
    list.push({
      slotIndex: 7,
      modelKey: "TorreArcana",
      isHq: false,
      maxHp: 720,
      points: 190,
      distanceFactor: 0.95,
      variant: "SECTOR_WARD",
      auraValue: 0.04,
    });
  }
  if (division <= 2) {
    list[0].maxHp = 1350;
    list[0].points = 380;
    list.push({
      slotIndex: 8,
      modelKey: "Polvorin",
      isHq: false,
      maxHp: 780,
      points: 210,
      distanceFactor: 1.05,
      variant: "MAGAZINE_NODE",
      auraValue: 0,
    });
  }
  if (division === 1) {
    list[6].maxHp = 800;
    list[6].points = 210;
    list.push({
      slotIndex: 9,
      modelKey: "SantuarioReal",
      isHq: false,
      maxHp: 1100,
      points: 420,
      distanceFactor: 1.25,
      variant: "ROYAL_CORE",
      auraValue: 0.05,
    });
  }
  return list;
}

export function isHubCampaignLiveEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED === "true";
}

export function getHubCampaignPhaseMadrid(nowDate = new Date()): "prep" | "live" | "results" {
  let weekday = "Mon";
  let hour = 12;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Madrid",
      weekday: "short",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(nowDate);
    for (const p of parts) {
      if (p.type === "weekday") weekday = p.value;
      else if (p.type === "hour") hour = parseInt(p.value, 10) % 24;
    }
  } catch {
    return "prep";
  }
  if (weekday === "Sat") return "live";
  if (weekday === "Sun") return hour < 15 ? "live" : "results";
  return "prep";
}

const EXECUTOR_MULT: Record<HubExecutorKind, number> = {
  HUMAN: 1.0,
  WILDCARD_BOT: 0.75,
  SUBSTITUTE_BOT: 0.6,
};

export interface HubDamagePreviewResult {
  authoritative: false;
  shotsFired: number;
  rawDamage: number;
  effectiveDamage: number;
  hpAfter: number;
  effectiveMitigationPct: number;
  defenderEnergyDisabled: boolean;
  hitMitigationCap: boolean;
  hitMinDamageFloor: boolean;
  flightDurationMs: number;
}

/**
 * Exact client preview mirror of src/campaign/computeAttackResolution.ts (v1.2.0).
 */
export function computeHubDamagePreview(params: {
  building: HubBuildingSpec;
  executorKind: HubExecutorKind;
  attackerEnergy: number;
  moraleBonusPct: number;
  adjacentAuraMitigationPct: number;
  defenderEnergyFactor?: number;
}): HubDamagePreviewResult {
  const effDist = Math.max(0.5, params.building.distanceFactor);
  const energyPerShot = 50 * effDist;
  const shots = Math.max(0, Math.min(4, Math.floor(params.attackerEnergy / energyPerShot)));
  const flightRatio = Math.max(0, Math.min(1, (effDist - 0.5) / 1.0));
  const flightDurationMs = Math.round(600 + flightRatio * 300);

  if (shots <= 0) {
    return {
      authoritative: false,
      shotsFired: 0,
      rawDamage: 0,
      effectiveDamage: 0,
      hpAfter: params.building.maxHp,
      effectiveMitigationPct: 0,
      defenderEnergyDisabled: params.executorKind === "SUBSTITUTE_BOT",
      hitMitigationCap: false,
      hitMinDamageFloor: false,
      flightDurationMs,
    };
  }

  const defDisabled = params.executorKind === "SUBSTITUTE_BOT";
  const defFactor = Math.max(0, Math.min(1, params.defenderEnergyFactor ?? 0.5));
  const defenseMitigation = defDisabled ? 0 : Math.min(0.15, defFactor * 0.15);
  const auraMitigation = Math.max(0, params.adjacentAuraMitigationPct);
  const uncapped = auraMitigation + defenseMitigation;
  const effectiveMitigationPct = Math.min(0.28, uncapped);
  const morale = Math.max(0, Math.min(10, params.moraleBonusPct));

  const rawDamage = Number(
    (shots * 120 * EXECUTOR_MULT[params.executorKind] * (1 + morale / 100)).toFixed(4)
  );
  const mitigated = Math.ceil(rawDamage * (1 - effectiveMitigationPct));
  const minFloor = Math.ceil(rawDamage * 0.25);
  const effectiveDamage = Math.max(minFloor, mitigated);
  const hpAfter = Math.max(0, params.building.maxHp - effectiveDamage);

  return {
    authoritative: false,
    shotsFired: shots,
    rawDamage,
    effectiveDamage,
    hpAfter,
    effectiveMitigationPct,
    defenderEnergyDisabled: defDisabled,
    hitMitigationCap: uncapped >= 0.28 - 1e-9,
    hitMinDamageFloor: effectiveDamage <= minFloor,
    flightDurationMs,
  };
}

export function sampleHubCatapultParabola(
  origin: { x: number; y: number; z: number },
  target: { x: number; y: number; z: number },
  progress: number,
  arcHeight: number = 0.52
): { x: number; y: number; z: number } {
  const t = Math.max(0, Math.min(1, progress));
  return {
    x: origin.x + (target.x - origin.x) * t,
    y: origin.y + (target.y - origin.y) * t + 4 * arcHeight * t * (1 - t),
    z: origin.z + (target.z - origin.z) * t,
  };
}
