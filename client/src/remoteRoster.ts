import type { PoseSample } from '../../shared/src/extPacket.js';

interface EntitySnapshot {
  t: number;
  pose: PoseSample;
}

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

function lerpVec3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  k: number,
  out: [number, number, number],
): void {
  out[0] = lerp(a[0], b[0], k);
  out[1] = lerp(a[1], b[1], k);
  out[2] = lerp(a[2], b[2], k);
}

function slerpQuat(
  a: readonly [number, number, number, number],
  b: readonly [number, number, number, number],
  k: number,
  out: [number, number, number, number],
): void {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (dot > 0.9995) {
    out[0] = lerp(a[0], bx, k);
    out[1] = lerp(a[1], by, k);
    out[2] = lerp(a[2], bz, k);
    out[3] = lerp(a[3], bw, k);
  } else {
    const theta0 = Math.acos(Math.min(1, dot));
    const theta = theta0 * k;
    const sinTheta = Math.sin(theta);
    const sinTheta0 = Math.sin(theta0);
    const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
    const s1 = sinTheta / sinTheta0;
    out[0] = s0 * a[0] + s1 * bx;
    out[1] = s0 * a[1] + s1 * by;
    out[2] = s0 * a[2] + s1 * bz;
    out[3] = s0 * a[3] + s1 * bw;
  }
  const m = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
  out[0] /= m; out[1] /= m; out[2] /= m; out[3] /= m;
}

/**
 * Buffer de interpolación para hasta 9 entidades remotas a la tasa nativa del visor (90/120 Hz).
 */
export class RemoteRoster {
  private readonly buffers = new Map<number, EntitySnapshot[]>();
  private interpDelayMs = 60;
  private maxExtrapMs = 60;

  setNetworkRate(hz: number): void {
    const interval = 1000 / Math.max(10, hz);
    this.interpDelayMs = Math.max(35, Math.min(160, Math.round(interval * 2)));
  }

  push(memberIdx: number, serverTimeMs: number, pose: PoseSample): void {
    let list = this.buffers.get(memberIdx);
    if (!list) {
      list = [];
      this.buffers.set(memberIdx, list);
    }
    const copy: PoseSample = {
      hp: [pose.hp[0], pose.hp[1], pose.hp[2]],
      hq: [pose.hq[0], pose.hq[1], pose.hq[2], pose.hq[3]],
      lp: [pose.lp[0], pose.lp[1], pose.lp[2]],
      lq: [pose.lq[0], pose.lq[1], pose.lq[2], pose.lq[3]],
      rp: [pose.rp[0], pose.rp[1], pose.rp[2]],
      rq: [pose.rq[0], pose.rq[1], pose.rq[2], pose.rq[3]],
      fl: pose.fl,
    };
    if (list.length > 0 && serverTimeMs <= list[list.length - 1].t) {
      list[list.length - 1] = { t: serverTimeMs, pose: copy };
    } else {
      list.push({ t: serverTimeMs, pose: copy });
      if (list.length > 24) list.shift();
    }
  }

  sample(memberIdx: number, nowServerMs: number, out: PoseSample): boolean {
    const list = this.buffers.get(memberIdx);
    if (!list || list.length === 0) return false;

    const renderTime = nowServerMs - this.interpDelayMs;
    if (renderTime <= list[0].t) {
      this.copyPose(list[0].pose, out);
      return true;
    }

    const last = list[list.length - 1];
    if (renderTime >= last.t) {
      if (list.length >= 2) {
        const prev = list[list.length - 2];
        const span = Math.max(1, last.t - prev.t);
        const extrapMs = Math.min(this.maxExtrapMs, renderTime - last.t);
        const k = 1 + extrapMs / span;
        lerpVec3(prev.pose.hp, last.pose.hp, k, out.hp);
        lerpVec3(prev.pose.lp, last.pose.lp, k, out.lp);
        lerpVec3(prev.pose.rp, last.pose.rp, k, out.rp);
        out.hq = [...last.pose.hq];
        out.lq = [...last.pose.lq];
        out.rq = [...last.pose.rq];
        out.fl = last.pose.fl;
        return true;
      }
      this.copyPose(last.pose, out);
      return true;
    }

    for (let i = list.length - 1; i >= 1; i--) {
      const a = list[i - 1];
      const b = list[i];
      if (a.t <= renderTime && renderTime <= b.t) {
        const k = (renderTime - a.t) / Math.max(1, b.t - a.t);
        lerpVec3(a.pose.hp, b.pose.hp, k, out.hp);
        lerpVec3(a.pose.lp, b.pose.lp, k, out.lp);
        lerpVec3(a.pose.rp, b.pose.rp, k, out.rp);
        slerpQuat(a.pose.hq, b.pose.hq, k, out.hq);
        slerpQuat(a.pose.lq, b.pose.lq, k, out.lq);
        slerpQuat(a.pose.rq, b.pose.rq, k, out.rq);
        out.fl = b.pose.fl;
        return true;
      }
    }

    this.copyPose(last.pose, out);
    return true;
  }

  private copyPose(src: PoseSample, dst: PoseSample): void {
    dst.hp[0] = src.hp[0]; dst.hp[1] = src.hp[1]; dst.hp[2] = src.hp[2];
    dst.lp[0] = src.lp[0]; dst.lp[1] = src.lp[1]; dst.lp[2] = src.lp[2];
    dst.rp[0] = src.rp[0]; dst.rp[1] = src.rp[1]; dst.rp[2] = src.rp[2];
    dst.hq[0] = src.hq[0]; dst.hq[1] = src.hq[1]; dst.hq[2] = src.hq[2]; dst.hq[3] = src.hq[3];
    dst.lq[0] = src.lq[0]; dst.lq[1] = src.lq[1]; dst.lq[2] = src.lq[2]; dst.lq[3] = src.lq[3];
    dst.rq[0] = src.rq[0]; dst.rq[1] = src.rq[1]; dst.rq[2] = src.rq[2]; dst.rq[3] = src.rq[3];
    dst.fl = src.fl;
  }

  clear(): void {
    this.buffers.clear();
  }
}
