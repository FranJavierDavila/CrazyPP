import type {
  BroadcastBallState,
  CompactPlayerPose,
  PoseTransform7,
} from "./broadcast-types";

/**
 * Decodificador binario puro de paquetes de extensión del Servidor Autoritativo v2
 * (`CrazyPP/shared/src/extPacket.ts`):
 * - `0xA1` ROSTER_POSES: 7 B cabecera + N × 33 B por jugador
 * - `0xA2` BALL_STATE: 49 B fijos (tableId, tick, serverTime, hitSeq, state, pos, vel, spin)
 */

export const EXT_ROSTER_POSES = 0xa1;
export const EXT_BALL_STATE = 0xa2;
export const TABLE_TOP_Y = 0.76;

const SQRT2_INV = 0.7071067811865475;

export function unpackQuat32(
  packed: number
): [number, number, number, number] {
  const out: [number, number, number, number] = [0, 0, 0, 1];
  const idx = (packed >>> 30) & 3;
  let sumSq = 0;
  let shift = 20;
  for (let i = 0; i < 4; i += 1) {
    if (i === idx) continue;
    const q10 = (packed >>> shift) & 1023;
    shift -= 10;
    const v = (q10 / 1023) * (2 * SQRT2_INV) - SQRT2_INV;
    out[i] = v;
    sumSq += v * v;
  }
  out[idx] = Math.sqrt(Math.max(0, 1 - sumSq));
  return out;
}

function readPos(
  dv: DataView,
  off: number,
  yAnchor: number
): [number, number, number] {
  return [
    dv.getInt16(off, true) / 2000,
    dv.getInt16(off + 2, true) / 2000 + yAnchor,
    dv.getInt16(off + 4, true) / 2000,
  ];
}

export interface DecodedV2RosterResult {
  tableId: number;
  serverTimeMs: number;
  poses: CompactPlayerPose[];
}

export function decodeRosterPosesBinary(
  bytes: Uint8Array,
  seq: number,
  yAnchor = TABLE_TOP_Y
): DecodedV2RosterResult | null {
  if (bytes.byteLength < 7 || bytes[0] !== EXT_ROSTER_POSES) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tableId = dv.getUint8(1);
  const serverTimeMs = dv.getUint32(2, true);
  const count = dv.getUint8(6);
  if (bytes.byteLength < 7 + count * 33) return null;

  const poses: CompactPlayerPose[] = [];
  let off = 7;
  let activeCounter = 0;

  for (let i = 0; i < count; i += 1) {
    const memberIdx = dv.getUint8(off);
    const roleCode = dv.getUint8(off + 1);
    off += 2;

    const hp = readPos(dv, off, yAnchor);
    off += 6;
    const hq = unpackQuat32(dv.getUint32(off, true));
    off += 4;

    const lp = readPos(dv, off, yAnchor);
    off += 6;
    const lq = unpackQuat32(dv.getUint32(off, true));
    off += 4;

    const rp = readPos(dv, off, yAnchor);
    off += 6;
    const rq = unpackQuat32(dv.getUint32(off, true));
    off += 4;

    const fl = dv.getUint8(off);
    off += 1;

    // Solo jugadores activos (roleCode === 0) ocupan los slots de pista A/B
    if (roleCode !== 0) continue;
    const slot = activeCounter === 0 && memberIdx % 2 === 0 ? "A" : activeCounter === 0 ? "A" : "B";
    activeCounter += 1;
    if (activeCounter > 2) continue;

    const paddleInLeft = (fl & 8) !== 0;
    const head: PoseTransform7 = [...hp, ...hq];
    const leftHand: PoseTransform7 = [...lp, ...lq];
    const rightHand: PoseTransform7 = [...rp, ...rq];
    const paddle: PoseTransform7 = paddleInLeft ? leftHand : rightHand;

    poses.push({
      slot,
      seq,
      gameTimeMs: serverTimeMs,
      serverTimeMs,
      flags: fl,
      head,
      leftHand,
      rightHand,
      paddle,
      animState: "ready",
    });
  }

  return { tableId, serverTimeMs, poses };
}

export function decodeBallStateBinary(
  bytes: Uint8Array
): (BroadcastBallState & { tableId: number; tick: number }) | null {
  if (bytes.byteLength < 49 || bytes[0] !== EXT_BALL_STATE) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tableId = dv.getUint8(1);
  const tick = dv.getUint32(2, true);
  const serverTime = dv.getUint32(6, true);
  const hitSeq = dv.getUint16(10, true);
  const stateCode = dv.getUint8(12);

  const pos: [number, number, number] = [
    dv.getFloat32(13, true),
    dv.getFloat32(17, true),
    dv.getFloat32(21, true),
  ];
  const vel: [number, number, number] = [
    dv.getFloat32(25, true),
    dv.getFloat32(29, true),
    dv.getFloat32(33, true),
  ];
  const spin: [number, number, number] = [
    dv.getFloat32(37, true),
    dv.getFloat32(41, true),
    dv.getFloat32(45, true),
  ];

  const state: BroadcastBallState["state"] =
    stateCode === 1
      ? "rally"
      : stateCode === 2
        ? "point"
        : stateCode === 3
          ? "over"
          : "serve";

  return {
    tableId,
    tick,
    seq: tick > 0 ? tick : hitSeq,
    gameTimeMs: serverTime,
    p: pos,
    v: vel,
    spin,
    state,
  };
}
