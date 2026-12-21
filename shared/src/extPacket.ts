/**
 * Paquetes binarios de extensión (nibble alto 0xA en byte0) para salas de 4 y 10 jugadores
 * y espectadores. PPNET.decodePacket rechaza versiones != 3, por lo que no hay colisión.
 *
 * Formato ROSTER_POSES (byte0 = 0xA1):
 *   [0] u8  0xA1
 *   [1] u8  tableId
 *   [2] u32 serverTime (little-endian)
 *   [6] u8  count (<= 9)
 *   Por cada entrada (33 bytes):
 *     u8  memberIdx
 *     u8  roleCode (0=active, 1=bench, 2=spectator)
 *     i16x3 hp (0.5 mm, y con yAnchor=0.76) + u32 quatPack(hq)
 *     i16x3 lp + u32 quatPack(lq)
 *     i16x3 rp + u32 quatPack(rq)
 *     u8  fl
 *
 * Formato BALL_STATE (byte0 = 0xA2, 47 bytes):
 *   [0]  u8  0xA2
 *   [1]  u8  tableId
 *   [2]  u32 tick
 *   [6]  u32 serverTime
 *   [10] u16 hitSeq
 *   [12] u8  state (0=serve, 1=rally, 2=point, 3=over)
 *   [13..24] f32x3 pos
 *   [25..36] f32x3 vel
 *   [37..48] f32x3 spin
 */
import { TABLE_TOP_Y } from './constants.js';

export const EXT_NIBBLE = 0xa0;
export const EXT_TYPE = {
  ROSTER_POSES: 0x01,
  BALL_STATE: 0x02,
} as const;

export interface PoseSample {
  hp: [number, number, number];
  hq: [number, number, number, number];
  lp: [number, number, number];
  lq: [number, number, number, number];
  rp: [number, number, number];
  rq: [number, number, number, number];
  fl: number;
}

export interface RosterPoseEntry {
  memberIdx: number;
  roleCode: number;
  pose: PoseSample;
}

export interface DecodedRosterPoses {
  kind: typeof EXT_TYPE.ROSTER_POSES;
  tableId: number;
  serverTime: number;
  entries: RosterPoseEntry[];
}

export interface BallStateExt {
  tableId: number;
  tick: number;
  serverTime: number;
  hitSeq: number;
  state: number;
  pos: [number, number, number];
  vel: [number, number, number];
  spin: [number, number, number];
}

const SQRT2_INV = 0.7071067811865475;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function packQuat32(q: readonly [number, number, number, number]): number {
  let x = q[0], y = q[1], z = q[2], w = q[3];
  const m = Math.hypot(x, y, z, w) || 1;
  x /= m; y /= m; z /= m; w /= m;
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), aw = Math.abs(w);
  let idx = 0;
  let max = ax;
  if (ay > max) { max = ay; idx = 1; }
  if (az > max) { max = az; idx = 2; }
  if (aw > max) { idx = 3; }
  const sign = (idx === 0 ? x : idx === 1 ? y : idx === 2 ? z : w) < 0 ? -1 : 1;
  const comps = [x * sign, y * sign, z * sign, w * sign];
  let out = (idx & 3) << 30;
  let shift = 20;
  for (let i = 0; i < 4; i++) {
    if (i === idx) continue;
    const norm = clamp((comps[i] + SQRT2_INV) / (2 * SQRT2_INV), 0, 1);
    const q10 = Math.round(norm * 1023) & 1023;
    out |= q10 << shift;
    shift -= 10;
  }
  return out >>> 0;
}

export function unpackQuat32(packed: number, out: [number, number, number, number]): [number, number, number, number] {
  const idx = (packed >>> 30) & 3;
  let sumSq = 0;
  let shift = 20;
  for (let i = 0; i < 4; i++) {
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

function writePos(dv: DataView, off: number, p: readonly [number, number, number], yAnchor: number): number {
  dv.setInt16(off, clamp(Math.round(p[0] * 2000), -32767, 32767), true);
  dv.setInt16(off + 2, clamp(Math.round((p[1] - yAnchor) * 2000), -32767, 32767), true);
  dv.setInt16(off + 4, clamp(Math.round(p[2] * 2000), -32767, 32767), true);
  return off + 6;
}

function readPos(dv: DataView, off: number, yAnchor: number, out: [number, number, number]): number {
  out[0] = dv.getInt16(off, true) / 2000;
  out[1] = dv.getInt16(off + 2, true) / 2000 + yAnchor;
  out[2] = dv.getInt16(off + 4, true) / 2000;
  return off + 6;
}

export function isExtPacket(buf: ArrayBuffer | Uint8Array): boolean {
  const view = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return view.byteLength >= 2 && (view[0] & 0xf0) === EXT_NIBBLE;
}

export function encodeRosterPoses(
  buf: ArrayBuffer,
  tableId: number,
  serverTime: number,
  entries: readonly RosterPoseEntry[],
  yAnchor: number = TABLE_TOP_Y,
): number {
  const count = Math.min(entries.length, 9);
  const needed = 7 + count * 33;
  if (buf.byteLength < needed) return 0;
  const dv = new DataView(buf);
  dv.setUint8(0, EXT_NIBBLE | EXT_TYPE.ROSTER_POSES);
  dv.setUint8(1, tableId & 0xff);
  dv.setUint32(2, serverTime >>> 0, true);
  dv.setUint8(6, count);
  let off = 7;
  for (let i = 0; i < count; i++) {
    const e = entries[i];
    dv.setUint8(off++, e.memberIdx & 0xff);
    dv.setUint8(off++, e.roleCode & 0xff);
    off = writePos(dv, off, e.pose.hp, yAnchor);
    dv.setUint32(off, packQuat32(e.pose.hq), true); off += 4;
    off = writePos(dv, off, e.pose.lp, yAnchor);
    dv.setUint32(off, packQuat32(e.pose.lq), true); off += 4;
    off = writePos(dv, off, e.pose.rp, yAnchor);
    dv.setUint32(off, packQuat32(e.pose.rq), true); off += 4;
    dv.setUint8(off++, e.pose.fl & 0xff);
  }
  return off;
}

export function decodeRosterPoses(
  buf: ArrayBuffer | Uint8Array,
  yAnchor: number = TABLE_TOP_Y,
  out?: DecodedRosterPoses,
): DecodedRosterPoses | null {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (u8.byteLength < 7 || u8[0] !== (EXT_NIBBLE | EXT_TYPE.ROSTER_POSES)) return null;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const tableId = dv.getUint8(1);
  const serverTime = dv.getUint32(2, true);
  const count = dv.getUint8(6);
  if (u8.byteLength < 7 + count * 33) return null;

  const target: DecodedRosterPoses = out ?? {
    kind: EXT_TYPE.ROSTER_POSES,
    tableId,
    serverTime,
    entries: [],
  };
  target.tableId = tableId;
  target.serverTime = serverTime;

  let off = 7;
  for (let i = 0; i < count; i++) {
    let item = target.entries[i];
    if (!item) {
      item = {
        memberIdx: 0,
        roleCode: 0,
        pose: {
          hp: [0, 0, 0], hq: [0, 0, 0, 1],
          lp: [0, 0, 0], lq: [0, 0, 0, 1],
          rp: [0, 0, 0], rq: [0, 0, 0, 1],
          fl: 0,
        },
      };
      target.entries[i] = item;
    }
    item.memberIdx = dv.getUint8(off++);
    item.roleCode = dv.getUint8(off++);
    off = readPos(dv, off, yAnchor, item.pose.hp);
    unpackQuat32(dv.getUint32(off, true), item.pose.hq); off += 4;
    off = readPos(dv, off, yAnchor, item.pose.lp);
    unpackQuat32(dv.getUint32(off, true), item.pose.lq); off += 4;
    off = readPos(dv, off, yAnchor, item.pose.rp);
    unpackQuat32(dv.getUint32(off, true), item.pose.rq); off += 4;
    item.pose.fl = dv.getUint8(off++);
  }
  target.entries.length = count;
  return target;
}

export const BALL_STATE_BYTES = 49;

export function encodeBallStateExt(buf: ArrayBuffer, b: BallStateExt): number {
  if (buf.byteLength < BALL_STATE_BYTES) return 0;
  const dv = new DataView(buf);
  dv.setUint8(0, EXT_NIBBLE | EXT_TYPE.BALL_STATE);
  dv.setUint8(1, b.tableId & 0xff);
  dv.setUint32(2, b.tick >>> 0, true);
  dv.setUint32(6, b.serverTime >>> 0, true);
  dv.setUint16(10, b.hitSeq & 0xffff, true);
  dv.setUint8(12, b.state & 0xff);
  dv.setFloat32(13, b.pos[0], true);
  dv.setFloat32(17, b.pos[1], true);
  dv.setFloat32(21, b.pos[2], true);
  dv.setFloat32(25, b.vel[0], true);
  dv.setFloat32(29, b.vel[1], true);
  dv.setFloat32(33, b.vel[2], true);
  dv.setFloat32(37, b.spin[0], true);
  dv.setFloat32(41, b.spin[1], true);
  dv.setFloat32(45, b.spin[2], true);
  return BALL_STATE_BYTES;
}

export function decodeBallStateExt(buf: ArrayBuffer | Uint8Array, out?: BallStateExt): BallStateExt | null {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (u8.byteLength < BALL_STATE_BYTES || u8[0] !== (EXT_NIBBLE | EXT_TYPE.BALL_STATE)) return null;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const t: BallStateExt = out ?? {
    tableId: 0, tick: 0, serverTime: 0, hitSeq: 0, state: 0,
    pos: [0, 0, 0], vel: [0, 0, 0], spin: [0, 0, 0],
  };
  t.tableId = dv.getUint8(1);
  t.tick = dv.getUint32(2, true);
  t.serverTime = dv.getUint32(6, true);
  t.hitSeq = dv.getUint16(10, true);
  t.state = dv.getUint8(12);
  t.pos[0] = dv.getFloat32(13, true);
  t.pos[1] = dv.getFloat32(17, true);
  t.pos[2] = dv.getFloat32(21, true);
  t.vel[0] = dv.getFloat32(25, true);
  t.vel[1] = dv.getFloat32(29, true);
  t.vel[2] = dv.getFloat32(33, true);
  t.spin[0] = dv.getFloat32(37, true);
  t.spin[1] = dv.getFloat32(41, true);
  t.spin[2] = dv.getFloat32(45, true);
  return t;
}
