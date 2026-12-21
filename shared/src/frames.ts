/**
 * Transformaciones de marco entre coordenadas locales de cada lado (A / B)
 * y el marco canónico del servidor (C = marco local del lado A, donde z > -1.6 es A y z < -1.6 es B).
 */
import { MIRROR_Z, TABLE_TOP_Y, type TeamSide } from './constants.js';

export type Vec3Tuple = [number, number, number];
export type QuatTuple = [number, number, number, number];

export function mirrorPos(p: readonly [number, number, number], out?: Vec3Tuple): Vec3Tuple {
  if (out) {
    out[0] = -p[0];
    out[1] = p[1];
    out[2] = MIRROR_Z - p[2];
    return out;
  }
  return [-p[0], p[1], MIRROR_Z - p[2]];
}

export function mirrorVec(v: readonly [number, number, number], out?: Vec3Tuple): Vec3Tuple {
  if (out) {
    out[0] = -v[0];
    out[1] = v[1];
    out[2] = -v[2];
    return out;
  }
  return [-v[0], v[1], -v[2]];
}

/**
 * Conjugación por giro de 180° alrededor del eje Y: R = (0, 1, 0, 0), R * q * R^-1 = [-x, y, -z, w].
 * Idéntica a NetLink.quatFromNet.
 */
export function mirrorQuat(q: readonly [number, number, number, number], out?: QuatTuple): QuatTuple {
  if (out) {
    out[0] = -q[0];
    out[1] = q[1];
    out[2] = -q[2];
    out[3] = q[3];
    return out;
  }
  return [-q[0], q[1], -q[2], q[3]];
}

/**
 * Convierte una posición de evento de bola recibida del cable PPNET (con Y relativa al tablero)
 * al marco canónico del servidor (con Y absoluta del mundo).
 */
export function evPosFromWire(
  senderSide: TeamSide,
  wirePos: readonly [number, number, number],
  tableTopY: number = TABLE_TOP_Y,
  out?: Vec3Tuple,
): Vec3Tuple {
  if (senderSide === 'A') {
    const res = out ?? [0, 0, 0];
    res[0] = -wirePos[0];
    res[1] = wirePos[1] + tableTopY;
    res[2] = MIRROR_Z - wirePos[2];
    return res;
  }
  if (out) {
    out[0] = wirePos[0];
    out[1] = wirePos[1] + tableTopY;
    out[2] = wirePos[2];
    return out;
  }
  return [wirePos[0], wirePos[1] + tableTopY, wirePos[2]];
}

/**
 * Convierte una velocidad o spin de evento recibido del cable PPNET al marco canónico.
 */
export function evVecFromWire(
  senderSide: TeamSide,
  wireVec: readonly [number, number, number],
  out?: Vec3Tuple,
): Vec3Tuple {
  if (senderSide === 'A') {
    return mirrorVec(wireVec, out);
  }
  if (out) {
    out[0] = wireVec[0];
    out[1] = wireVec[1];
    out[2] = wireVec[2];
    return out;
  }
  return [wireVec[0], wireVec[1], wireVec[2]];
}

/**
 * Convierte una posición canónica del servidor al formato de evento del cable PPNET
 * esperado por el cliente en `targetSide` (Y relativa al tablero).
 */
export function evPosToWire(
  targetSide: TeamSide,
  canonicalPos: readonly [number, number, number],
  tableTopY: number = TABLE_TOP_Y,
  out?: Vec3Tuple,
): Vec3Tuple {
  if (targetSide === 'A') {
    if (out) {
      out[0] = canonicalPos[0];
      out[1] = canonicalPos[1] - tableTopY;
      out[2] = canonicalPos[2];
      return out;
    }
    return [canonicalPos[0], canonicalPos[1] - tableTopY, canonicalPos[2]];
  }
  const res = out ?? [0, 0, 0];
  res[0] = -canonicalPos[0];
  res[1] = canonicalPos[1] - tableTopY;
  res[2] = MIRROR_Z - canonicalPos[2];
  return res;
}

/**
 * Convierte una velocidad o spin canónico del servidor al formato de evento esperado por `targetSide`.
 */
export function evVecToWire(
  targetSide: TeamSide,
  canonicalVec: readonly [number, number, number],
  out?: Vec3Tuple,
): Vec3Tuple {
  if (targetSide === 'A') {
    if (out) {
      out[0] = canonicalVec[0];
      out[1] = canonicalVec[1];
      out[2] = canonicalVec[2];
      return out;
    }
    return [canonicalVec[0], canonicalVec[1], canonicalVec[2]];
  }
  return mirrorVec(canonicalVec, out);
}

/**
 * Convierte una pose cruda (en marco local de `side`) al marco canónico del servidor.
 */
export function posePosToCanonical(
  side: TeamSide,
  localPos: readonly [number, number, number],
  out?: Vec3Tuple,
): Vec3Tuple {
  if (side === 'A') {
    if (out) {
      out[0] = localPos[0];
      out[1] = localPos[1];
      out[2] = localPos[2];
      return out;
    }
    return [localPos[0], localPos[1], localPos[2]];
  }
  return mirrorPos(localPos, out);
}

export function poseQuatToCanonical(
  side: TeamSide,
  localQuat: readonly [number, number, number, number],
  out?: QuatTuple,
): QuatTuple {
  if (side === 'A') {
    if (out) {
      out[0] = localQuat[0];
      out[1] = localQuat[1];
      out[2] = localQuat[2];
      out[3] = localQuat[3];
      return out;
    }
    return [localQuat[0], localQuat[1], localQuat[2], localQuat[3]];
  }
  return mirrorQuat(localQuat, out);
}

/**
 * Traduce un bando canónico ('A' | 'B') a la perspectiva del "anfitrión" que espera
 * el cliente invitado en `recipientSide` ('player' = rival del invitado, 'ai' = el propio invitado).
 */
export function hostPersp(
  subjectSide: TeamSide,
  recipientSide: TeamSide,
): 'player' | 'ai' {
  return subjectSide === recipientSide ? 'ai' : 'player';
}

/**
 * Traduce 'player' | 'ai' desde la perspectiva de un cliente en `clientSide` al bando canónico ('A' | 'B').
 */
export function canonicalSideFromClient(
  clientLocalWho: 'player' | 'ai',
  clientSide: TeamSide,
): TeamSide {
  if (clientLocalWho === 'player') return clientSide;
  return clientSide === 'A' ? 'B' : 'A';
}
