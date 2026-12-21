import type {
  ReplayEvent,
  ReplayFrame,
  SampledReplayState,
} from "./replay-types";

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Muestreo determinista y fiel en tiempo O(log N) sobre keyframes grabados.
 * No altera artificialmente las trayectorias ni inventa física.
 */
export function sampleReplayAtTime(
  frames: readonly ReplayFrame[],
  events: readonly ReplayEvent[],
  tMsRaw: number
): SampledReplayState {
  if (frames.length === 0) {
    return {
      tMs: 0,
      ball: [0, 0.9, 0],
      paddleA: [0, 0.95, 1.55],
      paddleB: [0, 0.95, -1.55],
      score: [0, 0],
      rally: 0,
      speedKmh: 0,
      recentBounce: null,
      lastEventLabel: "",
    };
  }

  const minT = frames[0][0];
  const maxT = frames[frames.length - 1][0];
  const tMs = Math.max(minT, Math.min(maxT, tMsRaw));

  // Búsqueda binaria del último frame <= tMs
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid][0] <= tMs) lo = mid;
    else hi = mid - 1;
  }

  const f0 = frames[lo];
  const f1 = frames[Math.min(frames.length - 1, lo + 1)];
  const span = f1[0] - f0[0];
  const alpha = span > 1e-3 ? Math.max(0, Math.min(1, (tMs - f0[0]) / span)) : 0;

  let score: [number, number] = [0, 0];
  let rally = 0;
  let speedKmh = 0;
  let lastEventLabel = "";
  let recentBounce: { pos: [number, number, number]; ageMs: number } | null = null;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.tMs > tMs) break;
    if (ev.score) score = [ev.score[0], ev.score[1]];
    if (typeof ev.rally === "number") rally = ev.rally;
    if (typeof ev.speedKmh === "number") speedKmh = ev.speedKmh;

    if (ev.type === "bounce" && ev.pos && tMs - ev.tMs <= 360) {
      recentBounce = { pos: ev.pos, ageMs: tMs - ev.tMs };
    }
    if (ev.type === "point") {
      lastEventLabel = ev.who === "A" ? "Punto Jugador A" : "Punto Jugador B";
    } else if (ev.type === "hit") {
      lastEventLabel = ev.speedKmh ? `Golpeo ${ev.speedKmh} km/h` : "Golpeo";
    } else if (ev.type === "serve") {
      lastEventLabel = "Saque";
    } else if (ev.type === "net") {
      lastEventLabel = "Roce de red";
    }
  }

  return {
    tMs,
    ball: [
      lerp(f0[1], f1[1], alpha),
      lerp(f0[2], f1[2], alpha),
      lerp(f0[3], f1[3], alpha),
    ],
    paddleA: [
      lerp(f0[4], f1[4], alpha),
      lerp(f0[5], f1[5], alpha),
      lerp(f0[6], f1[6], alpha),
    ],
    paddleB: [
      lerp(f0[7], f1[7], alpha),
      lerp(f0[8], f1[8], alpha),
      lerp(f0[9], f1[9], alpha),
    ],
    score,
    rally,
    speedKmh,
    recentBounce,
    lastEventLabel,
  };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Genera una repetición de exhibición determinista etiquetada explícitamente como `ai_demo`
 * (nunca presentada como partida real de usuarios) para demostrar el reproductor 3D y los highlights.
 */
export function generateDemoSampleReplay(): {
  frames: ReplayFrame[];
  events: ReplayEvent[];
  durationMs: number;
  bestRally: number;
  maxSpeedKmh: number;
  finalScore: [number, number];
} {
  const frames: ReplayFrame[] = [];
  const events: ReplayEvent[] = [];
  const tableH = 0.76;
  const tableHalfL = 1.37;

  // 3 puntos de exhibición: rally rápido, rally largo de 8 golpes con remate, y punto de partido
  const rallies: Array<{
    hits: number;
    winner: "A" | "B";
    scoreAfter: [number, number];
    baseSpeed: number;
  }> = [
    { hits: 5, winner: "A", scoreAfter: [10, 9], baseSpeed: 48 },
    { hits: 8, winner: "B", scoreAfter: [10, 10], baseSpeed: 58 },
    { hits: 6, winner: "A", scoreAfter: [11, 10], baseSpeed: 64 },
  ];

  let cursorMs = 0;
  let scoreA = 9;
  let scoreB = 9;
  let bestRally = 0;
  let maxSpeedKmh = 0;

  for (const r of rallies) {
    events.push({
      tMs: cursorMs,
      type: "serve",
      who: "A",
      score: [scoreA, scoreB],
      rally: 0,
    });

    let fromZ = tableHalfL + 0.14;
    let fromX = 0.15;
    let hitter: "A" | "B" = "A";

    for (let h = 1; h <= r.hits; h++) {
      const toZ = hitter === "A" ? -(tableHalfL + 0.14) : tableHalfL + 0.14;
      const toX = Math.sin(h * 1.9 + r.hits) * 0.56;
      const segMs = Math.max(460, 760 - h * 26);
      const speedKmh = Math.round(r.baseSpeed + h * 4.5);
      if (speedKmh > maxSpeedKmh) maxSpeedKmh = speedKmh;
      if (h > bestRally) bestRally = h;

      events.push({
        tMs: cursorMs,
        type: "hit",
        who: hitter,
        speedKmh,
        rally: h,
        score: [scoreA, scoreB],
        pos: [round3(fromX), round3(tableH + 0.22), round3(fromZ)],
      });

      const bounceFrac = 0.68;
      const bounceMs = cursorMs + Math.round(segMs * bounceFrac);
      const bounceX = lerp(fromX, toX, bounceFrac);
      const bounceZ = lerp(fromZ, toZ, bounceFrac);

      events.push({
        tMs: bounceMs,
        type: "bounce",
        side: hitter === "A" ? "B" : "A",
        pos: [round3(bounceX), round3(tableH + 0.02), round3(bounceZ)],
      });

      const stepMs = 33; // ~30 Hz
      for (let dt = 0; dt < segMs; dt += stepMs) {
        const u = dt / segMs;
        const bx = lerp(fromX, toX, u) + Math.sin(u * Math.PI) * 0.08 * (h % 2 === 0 ? 1 : -1);
        const bz = lerp(fromZ, toZ, u);

        // Dos arcos parabólicos: antes del bote y tras el bote
        let by: number;
        if (u <= bounceFrac) {
          const v = u / bounceFrac;
          by = tableH + 0.022 + 0.34 * Math.sin(v * Math.PI) + (1 - v) * 0.18;
        } else {
          const v = (u - bounceFrac) / (1 - bounceFrac);
          by = tableH + 0.022 + 0.24 * Math.sin(v * Math.PI * 0.72);
        }

        const p1x = hitter === "A" ? lerp(fromX, 0, Math.min(1, u * 1.4)) : lerp(0, toX, u);
        const p2x = hitter === "B" ? lerp(fromX, 0, Math.min(1, u * 1.4)) : lerp(0, toX, u);

        frames.push([
          cursorMs + dt,
          round3(bx),
          round3(by),
          round3(bz),
          round3(p1x),
          round3(tableH + 0.20),
          round3(tableHalfL + 0.22),
          round3(p2x),
          round3(tableH + 0.20),
          round3(-(tableHalfL + 0.22)),
        ]);
      }

      cursorMs += segMs;
      fromX = toX;
      fromZ = toZ;
      hitter = hitter === "A" ? "B" : "A";
    }

    scoreA = r.scoreAfter[0];
    scoreB = r.scoreAfter[1];
    events.push({
      tMs: cursorMs,
      type: "point",
      who: r.winner,
      score: [scoreA, scoreB],
      rally: r.hits,
    });
    cursorMs += 450;
  }

  events.push({
    tMs: cursorMs,
    type: "match_end",
    who: "A",
    score: [11, 10],
  });

  const durationMs = frames.length > 0 ? frames[frames.length - 1][0] : cursorMs;
  return {
    frames,
    events,
    durationMs,
    bestRally,
    maxSpeedKmh,
    finalScore: [11, 10],
  };
}
