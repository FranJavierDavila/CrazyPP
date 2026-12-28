/**
 * Curva de XP de CrazyPP VR (idéntica a public/game.html: XP_CURVA).
 * El nivel siempre se deriva del XP acumulado para evitar desincronización.
 */
const XP_CURVE = { base: 150, slope: 62, exp: 1.35 };

export function xpForLevel(level: number): number {
  const n = typeof level === "number" && level >= 1 ? Math.floor(level) : 1;
  return Math.round(XP_CURVE.base + XP_CURVE.slope * Math.pow(n - 1, XP_CURVE.exp));
}

export function levelFromXp(xp: number): number {
  const totalXp = typeof xp === "number" && Number.isFinite(xp) && xp > 0 ? xp : 0;
  let level = 1;
  let acc = 0;
  while (level < 200 && acc + xpForLevel(level) <= totalXp) {
    acc += xpForLevel(level);
    level += 1;
  }
  return level;
}
