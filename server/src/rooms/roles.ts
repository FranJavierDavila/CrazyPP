import type { MemberRole, TeamRotationPolicy, TeamSide } from '../../../shared/src/constants.js';

export interface RoleMember {
  sid: string;
  team: TeamSide;
  role: MemberRole;
  slot: string;
  tableId: number;
  pointsPlayedOnTurn: number;
}

export interface RotationConfig {
  policy: TeamRotationPolicy;
  rotateEveryPoints: number;
  maxActivePerTeamPerTable: number;
}

export function assignSlotsForTable(members: RoleMember[], tableId: number): void {
  let aIdx = 1;
  let bIdx = 1;
  for (const m of members) {
    if (m.tableId !== tableId) continue;
    if (m.role !== 'active_player') {
      m.slot = m.role;
      continue;
    }
    if (m.team === 'A') {
      m.slot = aIdx === 1 ? 'player' : 'mate';
      aIdx++;
    } else {
      m.slot = bIdx === 1 ? 'ai' : 'ai2';
      bIdx++;
    }
  }
}

/**
 * Ejecuta la rotación de relevos (relay) o secuencia tras un punto o fin de juego.
 * Devuelve true si hubo algún cambio en los jugadores activos.
 */
export function applyTeamRotation(
  members: RoleMember[],
  tableId: number,
  cfg: RotationConfig,
  eventType: 'point' | 'over',
): boolean {
  if (cfg.policy === 'relay' && eventType !== 'point') return false;
  if (cfg.policy === 'sequence' && eventType !== 'over') return false;

  let changed = false;
  for (const team of ['A', 'B'] as const) {
    const actives = members.filter(
      (m) => m.tableId === tableId && m.team === team && m.role === 'active_player',
    );
    const bench = members.filter(
      (m) => m.team === team && m.role === 'bench',
    );
    if (actives.length === 0 || bench.length === 0) continue;

    if (cfg.policy === 'relay') {
      for (const a of actives) a.pointsPlayedOnTurn++;
      const toRotate = actives.find((a) => a.pointsPlayedOnTurn >= cfg.rotateEveryPoints);
      if (toRotate) {
        const nextUp = bench[0];
        toRotate.role = 'bench';
        toRotate.pointsPlayedOnTurn = 0;
        nextUp.role = 'active_player';
        nextUp.tableId = tableId;
        nextUp.pointsPlayedOnTurn = 0;
        changed = true;
      }
    } else if (cfg.policy === 'sequence') {
      const out = actives[0];
      const nextUp = bench[0];
      out.role = 'bench';
      out.pointsPlayedOnTurn = 0;
      nextUp.role = 'active_player';
      nextUp.tableId = tableId;
      nextUp.pointsPlayedOnTurn = 0;
      changed = true;
    }
  }

  if (changed) {
    assignSlotsForTable(members, tableId);
  }
  return changed;
}
