export interface BallSnapshot {
  t: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  sx: number;
  sy: number;
  sz: number;
}

export class BallHistory {
  private readonly buf: BallSnapshot[];
  private head = 0;
  private count = 0;

  constructor(private readonly capacity: number = 128) {
    this.buf = Array.from({ length: capacity }, () => ({
      t: 0,
      px: 0, py: 0, pz: 0,
      vx: 0, vy: 0, vz: 0,
      sx: 0, sy: 0, sz: 0,
    }));
  }

  clear(): void {
    this.head = 0;
    this.count = 0;
  }

  push(
    tMs: number,
    pos: { x: number; y: number; z: number },
    vel: { x: number; y: number; z: number },
    spin: { x: number; y: number; z: number },
  ): void {
    const slot = this.buf[this.head];
    slot.t = tMs;
    slot.px = pos.x; slot.py = pos.y; slot.pz = pos.z;
    slot.vx = vel.x; slot.vy = vel.y; slot.vz = vel.z;
    slot.sx = spin.x; slot.sy = spin.y; slot.sz = spin.z;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  sampleAt(tMs: number): { px: number; py: number; pz: number; ageMs: number } | null {
    if (this.count === 0) return null;

    let older: BallSnapshot | null = null;
    let newer: BallSnapshot | null = null;

    for (let i = 0; i < this.count; i++) {
      const idx = (this.head - 1 - i + this.capacity) % this.capacity;
      const s = this.buf[idx];
      if (s.t <= tMs) {
        older = s;
        break;
      }
      newer = s;
    }

    if (older && newer && newer.t > older.t) {
      const alpha = (tMs - older.t) / (newer.t - older.t);
      return {
        px: older.px + (newer.px - older.px) * alpha,
        py: older.py + (newer.py - older.py) * alpha,
        pz: older.pz + (newer.pz - older.pz) * alpha,
        ageMs: Math.abs(this.latestTime() - tMs),
      };
    }

    const pick = older ?? newer!;
    return {
      px: pick.px,
      py: pick.py,
      pz: pick.pz,
      ageMs: Math.abs(this.latestTime() - pick.t),
    };
  }

  private latestTime(): number {
    if (this.count === 0) return 0;
    const idx = (this.head - 1 + this.capacity) % this.capacity;
    return this.buf[idx].t;
  }
}
