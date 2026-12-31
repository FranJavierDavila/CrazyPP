import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type ExecutorKind = 'HUMAN' | 'WILDCARD_BOT' | 'SUBSTITUTE_BOT';
export type FallbackOutcome = 'NO_VALID_TARGET_LOW_ENERGY' | 'BOARD_CLEARED_NO_OP';
export type ChallengeTier = 'NONE' | 'BRONZE' | 'SILVER' | 'GOLD' | 'MASTER';
export type DivisionNumber = 1 | 2 | 3 | 4 | 5;

export interface RulesetConfig {
  version: string;
  timezone: 'Europe/Madrid';
  teamSlots: number;
  attacksPerCombatant: number;
  seasonWeeks: number;
  scoring: { win: number; draw: number; loss: number };
  promotionRelegation: {
    fullGroupUp: number;
    fullGroupDown: number;
    smallGroupUp: number;
    smallGroupDown: number;
    minFullGroupSize: number;
  };
  inactivity: { consecutiveWeeksBeforeFlag: number; noRosterPoints: number };
  windows: {
    freezeAtLocal: string;
    opensAtLocal: string;
    closesAtLocal: string;
  };
  timers: {
    graceSeconds: number;
    hardLockCeilingSeconds: number;
    attackHeartbeatMs: number;
    reconnectGraceSeconds: number;
    salvoGraceSeconds: number;
  };
  membership: {
    antiMercenaryScope: 'WEEK' | 'SEASON';
    newMemberGraceHours: number;
    rejoinCooldownHours: number;
  };
  competitiveParity: boolean;
  skipHeadToHeadForNpc: boolean;
}

export interface BotWeightSet {
  finisherBonus: number;
  auraBreakerBonus: number;
  inverseDistanceWeight: number;
  corePenalty: number;
}

export interface CombatCurveConfig {
  version: string;
  executorMultipliers: Record<ExecutorKind, number>;
  baseMinEnergyPerShot: number;
  minDistanceFactor: number;
  maxShotsPerAttack: number;
  baseDamagePerShot: number;
  defenderEnergy: {
    defenseMitigationCap: number;
    referenceEnergy: number;
    energyScale: number;
    weights: {
      defensiveBot: number;
      structuralMitigation: number;
      salvoWear: number;
    };
    disableDefenderEnergyVsSubstitute: boolean;
    divisionAurasApplyToSubstitute: boolean;
  };
  combinedAuraAndDefenseCap: number;
  minEffectiveDamageRatio: number;
  hpRoundingMode: 'CEIL' | 'FLOOR' | 'ROUND';
  optionalMicroAim: {
    maxAngleDeg: number;
    affectsCompetitiveResult: false;
  };
  botTargeting: {
    executionOrder: ExecutorKind[];
    respectActiveLocks: boolean;
    avoidRedTrajectory: boolean;
    finisherHpRatioThreshold: number;
    spreadAcrossDistinctTargets: boolean;
    weightsByKind: Record<'WILDCARD_BOT' | 'SUBSTITUTE_BOT', BotWeightSet>;
  };
  fallbackOutcomes: FallbackOutcome[];
}

export interface MoraleConfig {
  version: string;
  maxTotalBonusPct: number;
  participation: {
    maxBonusPct: number;
    referenceActiveRatio: number;
    roundingStepPct: number;
  };
  objectives: {
    maxBonusPct: number;
    roundingStepPct: number;
    milestonesPct: number[];
  };
  challengeMoral: {
    maxBonusPct: number;
    roundingStepPct: number;
    minRosterFloor: number;
    minParticipantsForFullScale: number;
    targetSkillIndex: number;
    tierWeights: Record<ChallengeTier, number>;
    freezeAtSiegeOpen: true;
  };
  nextWeekStagingEnabled: boolean;
  hqStructuralHpBonusCapPct: number;
}

export interface RewardLane {
  enabled: boolean;
  competitiveEffect: false;
}

export interface RewardsSeasonConfig {
  version: string;
  payToWinAllowed: false;
  vrXpBonusPct: number;
  weeklyVrXpCap: number;
  lanes: {
    rankingDivision: RewardLane;
    leagueChampionPromotion: RewardLane;
    individualContribution: RewardLane;
    consistency: RewardLane;
  };
  badges: {
    club: string[];
    player: string[];
  };
}

export interface AuraDef {
  type: 'ADJACENT_MITIGATION_PCT';
  value: number;
}

export interface BuildingSeedDef {
  modelKey: string;
  count: number;
  maxHp: number;
  points: number;
  distanceFactor: number;
  variant?: string;
  aura?: AuraDef;
}

export interface ResolvedBuildingDef extends BuildingSeedDef {
  slotIndex: number;
  /** Decision A4: TorreBastion is the base HQ across divisions. */
  isHq: boolean;
}

export interface CombatContract {
  teamSlots: number;
  attacksPerCombatant: number;
  maxDefendersPerBuilding: number;
}

export interface RawDivisionConfig {
  division: DivisionNumber;
  name: string;
  extends?: string;
  combatContract: CombatContract;
  buildings?: BuildingSeedDef[];
  addedBuildings?: BuildingSeedDef[];
  overrides?: Array<Partial<BuildingSeedDef> & { modelKey: string }>;
}

export interface ResolvedDivisionConfig {
  division: DivisionNumber;
  name: string;
  combatContract: CombatContract;
  buildings: ResolvedBuildingDef[];
}

export interface CampaignConfigBundle {
  ruleset: RulesetConfig;
  combatCurve: CombatCurveConfig;
  morale: MoraleConfig;
  rewards: RewardsSeasonConfig;
  divisions: Record<DivisionNumber, ResolvedDivisionConfig>;
}

export interface RulesetSnapshot {
  version: string;
  timezone: 'Europe/Madrid';
  division: DivisionNumber;
  ruleset: RulesetConfig;
  combatCurve: CombatCurveConfig;
  morale: MoraleConfig;
  rewards: RewardsSeasonConfig;
  divisionConfig: ResolvedDivisionConfig;
}

export interface MaterializedSiegeWindowUtc {
  freezeAtUtc: string;
  opensAtUtc: string;
  closesAtUtc: string;
  durationHours: number;
}

export function readJsonWithBomStrip<T>(filePath: string): T {
  const rawBuf = fs.readFileSync(filePath);
  const text =
    rawBuf.length >= 3 && rawBuf[0] === 0xef && rawBuf[1] === 0xbb && rawBuf[2] === 0xbf
      ? rawBuf.subarray(3).toString('utf8')
      : rawBuf.toString('utf8');
  return JSON.parse(text) as T;
}

function resolveDivisionFromRaw(
  divNum: DivisionNumber,
  rawMap: Map<string, RawDivisionConfig>,
  visiting: Set<string> = new Set(),
): ResolvedDivisionConfig {
  const key = `div_${divNum}`;
  if (visiting.has(key)) {
    throw new Error(`Circular division inheritance detected at ${key}`);
  }
  visiting.add(key);

  const raw = rawMap.get(key);
  if (!raw) {
    throw new Error(`Missing division config: ${key}`);
  }

  let baseList: BuildingSeedDef[];
  if (!raw.extends) {
    baseList = (raw.buildings ?? []).map((b) => ({ ...b, aura: b.aura ? { ...b.aura } : undefined }));
  } else {
    const parentMatch = /^div_([1-5])$/.exec(raw.extends);
    if (!parentMatch) {
      throw new Error(`Invalid parent division reference '${raw.extends}' in ${key}`);
    }
    const parent = resolveDivisionFromRaw(Number(parentMatch[1]) as DivisionNumber, rawMap, visiting);
    baseList = parent.buildings.map((b) => ({
      modelKey: b.modelKey,
      count: b.count,
      maxHp: b.maxHp,
      points: b.points,
      distanceFactor: b.distanceFactor,
      ...(b.variant !== undefined ? { variant: b.variant } : {}),
      ...(b.aura !== undefined ? { aura: { ...b.aura } } : {}),
    }));
    const indexByKey = new Map<string, number>();
    baseList.forEach((b, i) => indexByKey.set(b.modelKey, i));

    for (const added of raw.addedBuildings ?? []) {
      if (indexByKey.has(added.modelKey)) {
        throw new Error(`Duplicate modelKey '${added.modelKey}' in ${key}`);
      }
      indexByKey.set(added.modelKey, baseList.length);
      baseList.push({ ...added, aura: added.aura ? { ...added.aura } : undefined });
    }

    for (const ov of raw.overrides ?? []) {
      const idx = indexByKey.get(ov.modelKey);
      if (idx === undefined) {
        throw new Error(`Orphan override modelKey '${ov.modelKey}' in ${key}`);
      }
      const prev = baseList[idx];
      baseList[idx] = {
        ...prev,
        ...ov,
        aura: ov.aura ? { ...ov.aura } : prev.aura,
      };
    }
  }

  const buildings: ResolvedBuildingDef[] = baseList.map((b, slotIndex) => ({
    ...b,
    slotIndex,
    isHq: b.modelKey === 'TorreBastion',
  }));

  return {
    division: raw.division,
    name: raw.name,
    combatContract: { ...raw.combatContract },
    buildings,
  };
}

function defaultConfigDir(): string {
  const besideModule = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../config/campaign/v1.2.0',
  );
  if (fs.existsSync(besideModule)) return besideModule;
  return path.join(process.cwd(), 'config', 'campaign', 'v1.2.0');
}

export function loadCampaignConfig(
  configDir: string = defaultConfigDir(),
): CampaignConfigBundle {
  const ruleset = readJsonWithBomStrip<RulesetConfig>(path.join(configDir, 'ruleset.json'));
  const combatCurve = readJsonWithBomStrip<CombatCurveConfig>(path.join(configDir, 'combat_curve.json'));
  const morale = readJsonWithBomStrip<MoraleConfig>(path.join(configDir, 'morale.json'));
  const rewards = readJsonWithBomStrip<RewardsSeasonConfig>(path.join(configDir, 'rewards_season.json'));

  const rawMap = new Map<string, RawDivisionConfig>();
  for (const divNum of [5, 4, 3, 2, 1] as DivisionNumber[]) {
    const raw = readJsonWithBomStrip<RawDivisionConfig>(
      path.join(configDir, 'divisions', `div_${divNum}.json`),
    );
    rawMap.set(`div_${divNum}`, raw);
  }

  const divisions: Record<DivisionNumber, ResolvedDivisionConfig> = {
    5: resolveDivisionFromRaw(5, rawMap),
    4: resolveDivisionFromRaw(4, rawMap),
    3: resolveDivisionFromRaw(3, rawMap),
    2: resolveDivisionFromRaw(2, rawMap),
    1: resolveDivisionFromRaw(1, rawMap),
  };

  return { ruleset, combatCurve, morale, rewards, divisions };
}

export function buildRulesetSnapshot(
  bundle: CampaignConfigBundle,
  division: DivisionNumber,
): RulesetSnapshot {
  const divisionConfig = bundle.divisions[division];
  if (!divisionConfig) {
    throw new Error(`Unknown division: ${division}`);
  }
  return Object.freeze({
    version: bundle.ruleset.version,
    timezone: bundle.ruleset.timezone,
    division,
    ruleset: structuredClone(bundle.ruleset),
    combatCurve: structuredClone(bundle.combatCurve),
    morale: structuredClone(bundle.morale),
    rewards: structuredClone(bundle.rewards),
    divisionConfig: structuredClone(divisionConfig),
  });
}

const WEEKDAY_OFFSET: Record<string, number> = {
  MON: 0,
  TUE: 1,
  WED: 2,
  THU: 3,
  FRI: 4,
  SAT: 5,
  SUN: 6,
};

function parseLocalWindowSpec(spec: string): { dayOffset: number; hour: number; minute: number } {
  const m = /^(MON|TUE|WED|THU|FRI|SAT|SUN) ([01]\d|2[0-3]):([0-5]\d)$/.exec(spec.trim());
  if (!m) throw new Error(`Invalid local window spec: ${spec}`);
  return {
    dayOffset: WEEKDAY_OFFSET[m[1]],
    hour: Number(m[2]),
    minute: Number(m[3]),
  };
}

function getTzParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Converts a wall-clock local date/time in `timeZone` (e.g. 'Europe/Madrid')
 * into an exact UTC Date, DST-safe across spring-forward and fall-back.
 */
export function zonedLocalToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string = 'Europe/Madrid',
): Date {
  const desiredAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // Two-pass fixed-point offset resolution handles DST transitions accurately.
  let guess = new Date(desiredAsUtcMs);
  for (let i = 0; i < 2; i++) {
    const p = getTzParts(guess, timeZone);
    const localAsUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
    const offsetMs = localAsUtcMs - guess.getTime();
    guess = new Date(desiredAsUtcMs - offsetMs);
  }
  return guess;
}

/**
 * Materializes weekly siege windows (`freezeAtLocal`, `opensAtLocal`, `closesAtLocal`)
 * for the week starting on `mondayLocalDate` (YYYY-MM-DD in Europe/Madrid) to UTC ISO-8601.
 */
export function materializeSiegeWindowUtc(
  mondayLocalDate: string,
  ruleset: Pick<RulesetConfig, 'timezone' | 'windows'>,
): MaterializedSiegeWindowUtc {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(mondayLocalDate);
  if (!m) throw new Error(`Expected YYYY-MM-DD Monday date, got '${mondayLocalDate}'`);
  const baseYear = Number(m[1]);
  const baseMonth = Number(m[2]);
  const baseDay = Number(m[3]);

  const toUtc = (spec: string): Date => {
    const { dayOffset, hour, minute } = parseLocalWindowSpec(spec);
    const d = new Date(Date.UTC(baseYear, baseMonth - 1, baseDay + dayOffset));
    return zonedLocalToUtc(
      d.getUTCFullYear(),
      d.getUTCMonth() + 1,
      d.getUTCDate(),
      hour,
      minute,
      ruleset.timezone,
    );
  };

  const freeze = toUtc(ruleset.windows.freezeAtLocal);
  const opens = toUtc(ruleset.windows.opensAtLocal);
  const closes = toUtc(ruleset.windows.closesAtLocal);

  if (!(freeze.getTime() <= opens.getTime() && opens.getTime() < closes.getTime())) {
    throw new Error('Materialized UTC siege window violates freeze <= opens < closes');
  }

  return {
    freezeAtUtc: freeze.toISOString(),
    opensAtUtc: opens.toISOString(),
    closesAtUtc: closes.toISOString(),
    durationHours: (closes.getTime() - opens.getTime()) / 3_600_000,
  };
}
