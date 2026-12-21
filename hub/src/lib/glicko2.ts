import type { CompetitiveTier } from "./competition-types";

/**
 * Implementación oficial del sistema Glicko-2 (Mark Glickman).
 * Separado estrictamente de los minijuegos web y del ELO local del casco VR.
 */

export const GLICKO2_SCALE = 173.7178;
export const GLICKO2_DEFAULT_RATING = 1500;
export const GLICKO2_DEFAULT_RD = 350;
export const GLICKO2_DEFAULT_VOLATILITY = 0.06;
export const GLICKO2_TAU = 0.5;
export const GLICKO2_EPSILON = 1e-6;
export const GLICKO2_MAX_ITERATIONS = 64;

export const ALLOWED_PHYSICS_VERSIONS = [
  "FIS7-PAL1",
  "PAL1",
  "v2-authoritative",
] as const;

export interface Glicko2RatingState {
  rating: number;
  rd: number;
  volatility: number;
}

export interface Glicko2MatchOutcome {
  playerA: Glicko2RatingState & { delta: number };
  playerB: Glicko2RatingState & { delta: number };
}

function toMu(rating: number): number {
  return (rating - GLICKO2_DEFAULT_RATING) / GLICKO2_SCALE;
}

function toPhi(rd: number): number {
  return rd / GLICKO2_SCALE;
}

function g(phi: number): number {
  return 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
}

function expectedScore(mu: number, oppMu: number, oppPhi: number): number {
  return 1 / (1 + Math.exp(-g(oppPhi) * (mu - oppMu)));
}

/**
 * Actualiza el rating de un jugador tras un partido único contra un rival.
 * Usa el algoritmo de Illinois con tope estricto de iteraciones (64).
 */
function updateSinglePlayer(
  player: Glicko2RatingState,
  opponent: Glicko2RatingState,
  score: number
): Glicko2RatingState & { delta: number } {
  const mu = toMu(player.rating);
  const phi = toPhi(player.rd);
  const sigma = Math.max(0.01, Math.min(0.2, player.volatility));

  const oppMu = toMu(opponent.rating);
  const oppPhi = toPhi(opponent.rd);

  const gOpp = g(oppPhi);
  const E = expectedScore(mu, oppMu, oppPhi);
  const v = 1 / (gOpp * gOpp * E * (1 - E));
  const delta = v * gOpp * (score - E);

  const a = Math.log(sigma * sigma);
  const tau2 = GLICKO2_TAU * GLICKO2_TAU;
  const phi2 = phi * phi;
  const delta2 = delta * delta;

  const f = (x: number): number => {
    const ex = Math.exp(x);
    const num = ex * (delta2 - phi2 - v - ex);
    const den = 2 * Math.pow(phi2 + v + ex, 2);
    return num / den - (x - a) / tau2;
  };

  let A = a;
  let B: number;
  if (delta2 > phi2 + v) {
    B = Math.log(delta2 - phi2 - v);
  } else {
    let k = 1;
    while (f(a - k * GLICKO2_TAU) < 0 && k < GLICKO2_MAX_ITERATIONS) {
      k += 1;
    }
    B = a - k * GLICKO2_TAU;
  }

  let fA = f(A);
  let fB = f(B);
  let iter = 0;

  while (Math.abs(B - A) > GLICKO2_EPSILON && iter < GLICKO2_MAX_ITERATIONS) {
    iter += 1;
    const denom = fB - fA;
    if (Math.abs(denom) < 1e-12) break;
    const C = A + ((A - B) * fA) / denom;
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA /= 2;
    }
    B = C;
    fB = fC;
  }

  const newSigma = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi2 + newSigma * newSigma);
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const newMu = mu + newPhi * newPhi * gOpp * (score - E);

  const newRating = Math.round((GLICKO2_DEFAULT_RATING + GLICKO2_SCALE * newMu) * 10) / 10;
  const newRd = Math.round(
    Math.max(30, Math.min(GLICKO2_DEFAULT_RD, GLICKO2_SCALE * newPhi)) * 10
  ) / 10;
  const roundedVol = Math.round(newSigma * 100000) / 100000;

  return {
    rating: newRating,
    rd: newRd,
    volatility: roundedVol,
    delta: Math.round((newRating - player.rating) * 10) / 10,
  };
}

/**
 * Calcula la actualización Glicko-2 simétrica de un enfrentamiento 1v1.
 * `scoreA` = 1 si gana A, 0 si gana B (o 0.5 para empate teórico).
 */
export function updateGlicko2Match(
  playerA: Glicko2RatingState,
  playerB: Glicko2RatingState,
  scoreA: number
): Glicko2MatchOutcome {
  const clampedA = Math.max(0, Math.min(1, scoreA));
  const clampedB = 1 - clampedA;
  return {
    playerA: updateSinglePlayer(playerA, playerB, clampedA),
    playerB: updateSinglePlayer(playerB, playerA, clampedB),
  };
}

/**
 * Aplica el decaimiento de incertidumbre (RD) por periodos de inactividad
 * sin penalizar artificialmente la media del rating.
 */
export function applyInactivityDecay(
  rd: number,
  volatility: number,
  periodsInactive: number
): number {
  if (periodsInactive <= 0) return rd;
  const phi = toPhi(rd);
  const decayedPhi = Math.sqrt(phi * phi + periodsInactive * volatility * volatility);
  return Math.round(Math.min(GLICKO2_DEFAULT_RD, decayedPhi * GLICKO2_SCALE) * 10) / 10;
}

export function tierFromRating(rating: number): CompetitiveTier {
  if (rating >= 2000) return "master";
  if (rating >= 1800) return "diamond";
  if (rating >= 1650) return "platinum";
  if (rating >= 1500) return "gold";
  if (rating >= 1350) return "silver";
  return "bronze";
}

export interface MatchAnomalyInput {
  playerAId: string;
  playerBId: string;
  scoreA: number;
  scoreB: number;
  durationSec: number;
  physicsVersion: string;
  recentPairMatches24h: number;
}

/**
 * Reglas de integridad competitiva VR:
 * Cualquier anomalía marca el partido como `flagged_review` para revisión manual
 * sin alterar ratings hasta aprobación de un administrador.
 */
export function detectMatchAnomaly(input: MatchAnomalyInput): string[] {
  const reasons: string[] = [];

  if (input.playerAId === input.playerBId) {
    reasons.push("self_match: mismo jugador en ambos lados");
  }

  const maxScore = Math.max(input.scoreA, input.scoreB);
  const minScore = Math.min(input.scoreA, input.scoreB);
  const diff = maxScore - minScore;

  if (input.scoreA < 0 || input.scoreB < 0) {
    reasons.push("illegal_score: puntuación negativa");
  } else if (input.scoreA === input.scoreB) {
    reasons.push("illegal_score: un partido de ping pong no puede terminar en empate");
  } else if (maxScore < 11) {
    reasons.push(`illegal_score: el ganador (${maxScore}) no alcanza los 11 puntos reglamentarios`);
  } else if (diff < 2) {
    reasons.push("illegal_score: se requiere diferencia mínima de 2 puntos");
  } else if (maxScore > 11 && diff !== 2) {
    reasons.push(
      `illegal_score: en deuce (${maxScore}-${minScore}) la diferencia exacta debe ser de 2 puntos`
    );
  }

  if (input.durationSec < 15) {
    reasons.push(`short_duration: duración anómala (${input.durationSec}s < 15s)`);
  }

  const allowed = ALLOWED_PHYSICS_VERSIONS as readonly string[];
  if (!allowed.includes(input.physicsVersion)) {
    reasons.push(`unauthorized_physics: versión de física no homologada (${input.physicsVersion})`);
  }

  if (input.recentPairMatches24h >= 5) {
    reasons.push(
      `repeat_farming: ${input.recentPairMatches24h} partidos previos entre los mismos jugadores en 24h`
    );
  }

  return reasons;
}
