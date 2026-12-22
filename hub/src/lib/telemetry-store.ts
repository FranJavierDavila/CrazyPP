import fs from "node:fs";
import path from "node:path";

export interface TelemetryEvent {
  e: string;
  t: number;
  _rec: number;
  sid?: string;
  pid?: string;
  n?: string;
  v?: string;
  platform?: string;
  fps?: number;
  dur?: number;
  div?: string;
  r?: string;
  est?: string;
  dif?: string;
  mejor?: number;
  motivo?: string;
  msg?: string;
  cat?: string;
  val?: number;
  xrActualHz?: number;
  xrTargetHz?: number;
  cpuMs?: number;
  calls?: number;
  tris?: number;
  scale?: number;
  fovea?: number;
  tier?: string;
}

export interface TelemetryDailyPoint {
  day: string; // YYYY-MM-DD
  events: number;
  boots: number;
  sessions: number;
  uniquePlayers: number;
  newPlayers: number;
}

export interface TelemetryPlayerRow {
  playerKey: string;
  name: string;
  platform: string;
  version: string;
  sessions: number;
  events: number;
  vrDurationSec: number;
  avgFps: number | null;
  firstSeen: number;
  lastSeen: number;
}

export interface TelemetryPlayerDetail {
  player: TelemetryPlayerRow;
  championships: Array<{ name: string; plays: number; bestScore: number | null }>;
  fpsHistory: Array<{ ts: number; fps: number; durMin: number }>;
  eventBreakdown: Array<{ event: string; label: string; count: number }>;
  recentEvents: Array<{ ts: number; e: string; phrase: string; version?: string }>;
}

export interface TelemetryDashboard {
  generatedAt: string;
  windowDays: number;
  health: {
    status: "healthy" | "warning" | "critical";
    avgFps: number | null;
    errors24h: number;
    errorRatePct: number;
    activeNow: number;
  };
  kpis: {
    totalEvents: number;
    eventsToday: number;
    sessionsToday: number;
    totalSessions: number;
    uniquePlayers: number;
    activeNow: number;
    avgVrDurationSec: number;
    avgQuestFps: number | null;
    errors24h: number;
  };
  daily: TelemetryDailyPoint[];
  retention: {
    d1Pct: number | null;
    d7Pct: number | null;
    d30Pct: number | null;
    cohortSize: number;
  };
  platforms: Array<{ id: string; label: string; count: number; pct: number; color: string }>;
  versions: Array<{ version: string; count: number; pct: number; isLatest: boolean }>;
  families: Array<{ name: string; color: string; count: number; pct: number }>;
  topEvents: Array<{ event: string; label: string; count: number; color: string }>;
  fpsSeries: Array<{
    ts: number;
    fps: number;
    player: string;
    durMin: number;
    xrActualHz?: number;
    xrTargetHz?: number;
    cpuMs?: number;
    calls?: number;
    tris?: number;
    scale?: number;
    fovea?: number;
    tier?: string;
  }>;
  vrPerfSummary: {
    samples: number;
    avgActualHz: number | null;
    avgTargetHz: number | null;
    avgCpuMs: number | null;
    avgCalls: number | null;
    avgTris: number | null;
    latest: {
      ts: number;
      player: string;
      fps: number | null;
      xrActualHz: number | null;
      xrTargetHz: number | null;
      cpuMs: number | null;
      calls: number | null;
      tris: number | null;
      scale: number | null;
      fovea: number | null;
      tier: string | null;
    } | null;
  };
  championships: Array<{ name: string; plays: number; bestScore: number | null }>;
  players: TelemetryPlayerRow[];
  timeline: Array<{ ts: number; e: string; phrase: string; color: string; player: string }>;
  errors: Array<{ ts: number; e: string; message: string; player: string; version: string }>;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_BATCH = 100;
const MAX_EVENT_BYTES = 2048;

const EVENT_LABELS: Record<string, string> = {
  boot: "Arranques del juego",
  page_close: "Cierres de la página",
  vr_start: "Entradas en casco (VR)",
  vr_end: "Salidas del casco (VR)",
  vr_ping: "Pulsos de rendimiento VR",
  latido: "Pulsos de rendimiento",
  ai_style: "Cambios del rival IA",
  perfil: "Cambios de perfil",
  bola_guard: "Protecciones de la bola",
  net_match: "Partidas online",
  net_ice: "Conexiones directas P2P/ICE",
  carrera: "Campeonatos en marcha",
  resultado: "Resultados de partida",
  champ_rank: "Récords de campeonato",
  ver_selfcheck: "Comprobaciones de versión",
  ver_mismatch: "Avisos de versión distinta",
  boot_timeout: "Timeout de arranque",
  storage_lleno: "Almacenamiento lleno",
  error: "Error en cliente",
  js_error: "Error JavaScript",
};

const FAMILIES: Array<{ name: string; events: string[]; color: string }> = [
  {
    name: "Partidas y red",
    events: ["net_match", "net_ice", "carrera", "resultado", "champ_rank"],
    color: "#fb923c",
  },
  {
    name: "Realidad virtual",
    events: ["vr_start", "vr_end", "vr_ping", "latido"],
    color: "#22d3ee",
  },
  {
    name: "Arranques y cierres",
    events: ["boot", "page_close"],
    color: "#38bdf8",
  },
  {
    name: "Ajustes y juego",
    events: ["ai_style", "perfil", "bola_guard"],
    color: "#a78bfa",
  },
  {
    name: "Control de versiones",
    events: ["ver_selfcheck", "ver_mismatch"],
    color: "#fbbf24",
  },
  {
    name: "Errores y alertas",
    events: ["error", "js_error", "boot_timeout", "storage_lleno", "crash"],
    color: "#f87171",
  },
];

function familyOf(evName: string, cat?: string): { name: string; color: string } {
  if (cat === "error" || /error|err|fail|timeout|crash/i.test(evName)) {
    return { name: "Errores y alertas", color: "#f87171" };
  }
  for (const fam of FAMILIES) {
    if (fam.events.includes(evName)) return { name: fam.name, color: fam.color };
  }
  return { name: "Otros", color: "#64748b" };
}

function isErrorEvent(ev: TelemetryEvent): boolean {
  return (
    ev.cat === "error" ||
    ev.e === "error" ||
    ev.e === "js_error" ||
    ev.e === "boot_timeout" ||
    ev.e === "storage_lleno" ||
    ev.e === "ver_mismatch" ||
    /error|crash|exception/i.test(ev.e)
  );
}

function describeEventEs(ev: TelemetryEvent): string {
  const who = ev.n || "Jugador";
  switch (ev.e) {
    case "boot":
      return `${who} inició el juego (${ev.platform === "vr" ? "casco VR" : ev.platform === "hub" ? "Hub" : "pantalla"})`;
    case "page_close":
      return `${who} cerró la sesión`;
    case "vr_start":
      return `${who} entró en modo VR`;
    case "vr_end":
      return `${who} salió de VR${ev.dur ? ` tras ${formatDurShort(ev.dur)}` : ""}`;
    case "vr_ping":
    case "latido": {
      const parts: string[] = [];
      if (ev.fps) parts.push(`${Math.round(ev.fps)} FPS`);
      if (ev.xrActualHz || ev.xrTargetHz) {
        parts.push(`${ev.xrActualHz ?? "—"}/${ev.xrTargetHz ?? "—"} Hz`);
      }
      if (typeof ev.cpuMs === "number" && ev.cpuMs > 0) parts.push(`${ev.cpuMs.toFixed(1)} ms`);
      if (typeof ev.calls === "number" && ev.calls > 0) parts.push(`${ev.calls} calls`);
      if (typeof ev.tris === "number" && ev.tris > 0) {
        parts.push(`${Math.round(ev.tris / 1000)}k tris`);
      }
      const meta: string[] = [];
      if (ev.tier) meta.push(ev.tier);
      if (typeof ev.scale === "number") meta.push(`${ev.scale.toFixed(2)}×`);
      if (typeof ev.fovea === "number") meta.push(`ffr ${ev.fovea.toFixed(2)}`);
      const suffix = parts.length ? ` · ${parts.join(" · ")}` : "";
      const metaStr = meta.length ? ` (${meta.join(" · ")})` : "";
      return `Pulso VR de ${who}${suffix}${metaStr}`;
    }
    case "ai_style":
      return `${who} cambió rival IA${ev.est ? ` (${ev.est}${ev.dif ? ` · ${ev.dif}` : ""})` : ""}`;
    case "perfil":
      return `${who} cambió de perfil`;
    case "bola_guard":
      return `Protección de bola activada${ev.motivo ? ` (${ev.motivo})` : ""}`;
    case "net_match":
      return `${who} jugó una partida online`;
    case "net_ice":
      return `Conexión directa establecida (${who})`;
    case "carrera":
      return `${who} compite en campeonato${ev.div ? ` (${ev.div})` : ""}`;
    case "resultado":
      return `${who} terminó partida${ev.div ? ` (${ev.div})` : ""}${ev.r ? ` vs ${ev.r}` : ""}`;
    case "champ_rank":
      return `Nuevo récord de ${who}${typeof ev.mejor === "number" ? ` · ${ev.mejor} pts` : ""}`;
    case "ver_selfcheck":
      return `Comprobación de versión (${ev.v || "—"})`;
    case "ver_mismatch":
      return `Aviso: versión distinta a la oficial (${ev.v || "—"})`;
    case "boot_timeout":
      return `Timeout de arranque${ev.msg ? `: ${ev.msg}` : ""}`;
    case "storage_lleno":
      return `Almacenamiento lleno en dispositivo de ${who}`;
    default:
      if (isErrorEvent(ev)) {
        return `Error (${ev.e})${ev.msg ? `: ${ev.msg}` : ""}`;
      }
      return EVENT_LABELS[ev.e] ? `${EVENT_LABELS[ev.e]} (${who})` : `Evento ${ev.e} (${who})`;
  }
}

function formatDurShort(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  return `${(s / 3600).toFixed(1)} h`;
}

function parseSemverParts(v: string): number[] {
  return String(v || "")
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map((x) => Number(x));
}

function compareSemverDesc(a: string, b: string): number {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return b.localeCompare(a);
}

function toDayKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function safeStr(v: unknown, maxLen = 80): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/[\r\n\t]+/g, " ").trim();
  if (!s) return undefined;
  return s.slice(0, maxLen);
}

function safeNum(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

/**
 * Sanea y normaliza un evento crudo procedente de `__PP_TELE`, `PP_TEL` o array directo.
 * NUNCA persiste IP, User-Agent ni cabeceras HTTP.
 */
export function sanitizeTelemetryEvent(raw: unknown, nowMs = Date.now()): TelemetryEvent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;

  const evName = safeStr(o.e ?? o.ev, 40);
  if (!evName) return null;

  try {
    if (JSON.stringify(o).length > MAX_EVENT_BYTES) return null;
  } catch {
    return null;
  }

  let ts = safeNum(o.t ?? o.ts);
  if (ts === undefined || ts < 1_577_836_800_000 || ts > nowMs + 86_400_000) {
    ts = nowMs;
  }

  // Extraer props anidadas si vienen en formato PP_TEL
  let props: Record<string, unknown> = {};
  if (o.props && typeof o.props === "object" && !Array.isArray(o.props)) {
    props = o.props as Record<string, unknown>;
  } else if (typeof o.props === "string") {
    try {
      const parsed = JSON.parse(o.props) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        props = parsed as Record<string, unknown>;
      }
    } catch {
      /* ignore malformed props */
    }
  }

  const rawPlat = (safeStr(o.platform ?? o.plat ?? props.platform, 16) || "").toLowerCase();
  const platform =
    rawPlat === "vr" || rawPlat === "xr" || rawPlat === "quest" || rawPlat === "webxr"
      ? "vr"
      : rawPlat === "hub"
        ? "hub"
        : rawPlat
          ? "2d"
          : undefined;

  const out: TelemetryEvent = {
    e: evName,
    t: Math.round(ts),
    _rec: nowMs,
  };

  const sid = safeStr(o.sid, 64);
  const pid = safeStr(o.pid, 64);
  const n = safeStr(o.n ?? o.nombre, 40);
  const v = safeStr(o.v ?? o.ver, 32);
  const fps = safeNum(o.fps ?? props.fps ?? props.perf_fps);
  const dur = safeNum(o.dur ?? o.dur_s ?? props.dur);
  const div = safeStr(o.div ?? o.champ ?? o.parte, 48);
  const r = safeStr(o.r ?? o.rival, 40);
  const est = safeStr(o.est, 32);
  const dif = safeStr(o.dif, 24);
  const mejor = safeNum(o.mejor ?? o.score);
  const motivo = safeStr(o.motivo, 80);
  const msg = safeStr(o.msg ?? o.m ?? o.err ?? props.msg, 180);
  const cat = safeStr(o.cat, 24);
  const val = safeNum(o.val);
  const xrActualHz = safeNum(
    o.xrActualHz ?? props.xrActualHz ?? props.perf_xrActualHz ?? props.perf_hz ?? props.perf_srate
  );
  const xrTargetHz = safeNum(
    o.xrTargetHz ?? props.xrTargetHz ?? props.perf_xrTargetHz ?? props.perf_tgt
  );
  const cpuMs = safeNum(o.cpuMs ?? props.cpuMs ?? props.perf_cpuMs ?? props.perf_cpu);
  const calls = safeNum(o.calls ?? props.calls ?? props.perf_calls);
  const tris = safeNum(o.tris ?? props.tris ?? props.perf_tris);
  const scale = safeNum(o.scale ?? props.scale ?? props.perf_scale ?? props.perf_sc);
  const fovea = safeNum(o.fovea ?? props.fovea ?? props.perf_fovea ?? props.perf_fv);
  const tier = safeStr(o.tier ?? props.tier ?? props.perf_tier, 24);

  if (sid) out.sid = sid;
  if (pid) out.pid = pid;
  if (n) out.n = n;
  if (v) out.v = v;
  if (platform) out.platform = platform;
  if (fps !== undefined && fps > 0 && fps <= 240) out.fps = Math.round(fps * 10) / 10;
  if (dur !== undefined && dur >= 0 && dur < 86_400) out.dur = Math.round(dur);
  if (div) out.div = div;
  if (r) out.r = r;
  if (est) out.est = est;
  if (dif) out.dif = dif;
  if (mejor !== undefined) out.mejor = mejor;
  if (motivo) out.motivo = motivo;
  if (msg) out.msg = msg;
  if (cat) out.cat = cat;
  if (val !== undefined) out.val = val;
  if (xrActualHz !== undefined && xrActualHz > 0 && xrActualHz <= 240) {
    out.xrActualHz = Math.round(xrActualHz);
  }
  if (xrTargetHz !== undefined && xrTargetHz > 0 && xrTargetHz <= 240) {
    out.xrTargetHz = Math.round(xrTargetHz);
  }
  if (cpuMs !== undefined && cpuMs >= 0 && cpuMs <= 250) {
    out.cpuMs = Math.round(cpuMs * 10) / 10;
  }
  if (calls !== undefined && calls >= 0 && calls <= 50_000) {
    out.calls = Math.round(calls);
  }
  if (tris !== undefined && tris >= 0 && tris <= 50_000_000) {
    out.tris = Math.round(tris);
  }
  if (scale !== undefined && scale >= 0.25 && scale <= 3) {
    out.scale = Math.round(scale * 1000) / 1000;
  }
  if (fovea !== undefined && fovea >= 0 && fovea <= 1) {
    out.fovea = Math.round(fovea * 1000) / 1000;
  }
  if (tier) out.tier = tier;

  return out;
}

export class TelemetryStore {
  private readonly filePath: string;
  private readonly rateHits = new Map<string, number[]>();

  constructor(customFilePath?: string) {
    this.filePath =
      customFilePath ||
      process.env.CRAZYPP_TELEMETRY_FILE ||
      path.join(process.cwd(), "data", "telemetry", "events.jsonl");
  }

  public checkRateLimit(clientKey: string, limitPerMin = 120): boolean {
    const now = Date.now();
    const cutoff = now - 60_000;
    const prev = (this.rateHits.get(clientKey) ?? []).filter((ts) => ts > cutoff);
    if (prev.length >= limitPerMin) {
      this.rateHits.set(clientKey, prev);
      return false;
    }
    prev.push(now);
    this.rateHits.set(clientKey, prev);
    return true;
  }

  private ensureDir(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private rotateIfNeeded(): void {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const st = fs.statSync(this.filePath);
      if (st.size >= MAX_FILE_BYTES) {
        fs.renameSync(this.filePath, `${this.filePath}.old`);
      }
    } catch {
      /* ignore rotation failure */
    }
  }

  public readAll(): TelemetryEvent[] {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const raw = fs.readFileSync(this.filePath, "utf8");
      const out: TelemetryEvent[] = [];
      for (const line of raw.split("\n")) {
        const s = line.trim();
        if (!s) continue;
        try {
          const parsed = JSON.parse(s) as TelemetryEvent;
          if (parsed && typeof parsed.e === "string") {
            out.push(parsed);
          }
        } catch {
          /* skip malformed line */
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  public countEvents(): number {
    return this.readAll().length;
  }

  /**
   * Acepta cualquier formato de lote del ecosistema CrazyPP:
   * - `{ app, events: [...] }` (__PP_TELE)
   * - `{ clave, pid, nombre, pais, lote: [...] }` (PP_TEL nativo de game.html -> /api/telemetry/eventos)
   * - `[{ e, ... }, ...]` (array directo)
   * - `{ eventos: [...] }` (PP_TEL legado)
   * - `{ e, ... }` (evento único)
   */
  public ingestPayload(raw: unknown, nowMs = Date.now()): { accepted: number; dropped: number } {
    let list: unknown[] = [];
    let envelopePid: string | undefined;
    let envelopeName: string | undefined;

    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === "object") {
      const obj = raw as Record<string, unknown>;
      envelopePid = safeStr(obj.pid, 64);
      envelopeName = safeStr(obj.nombre ?? obj.n, 40);
      if (Array.isArray(obj.lote)) {
        list = obj.lote;
      } else if (Array.isArray(obj.events)) {
        list = obj.events;
      } else if (Array.isArray(obj.eventos)) {
        list = obj.eventos;
      } else if (typeof obj.e === "string" || typeof obj.ev === "string") {
        list = [obj];
      }
    }

    if (list.length === 0) return { accepted: 0, dropped: 0 };

    const slice = list.slice(0, MAX_BATCH);
    const lines: string[] = [];
    let dropped = Math.max(0, list.length - slice.length);

    for (const item of slice) {
      const mergedItem =
        item && typeof item === "object" && !Array.isArray(item) && (envelopePid || envelopeName)
          ? {
              ...(envelopePid ? { pid: envelopePid } : {}),
              ...(envelopeName ? { n: envelopeName } : {}),
              ...(item as Record<string, unknown>),
            }
          : item;
      const clean = sanitizeTelemetryEvent(mergedItem, nowMs);
      if (clean) {
        lines.push(JSON.stringify(clean));
      } else {
        dropped += 1;
      }
    }

    if (lines.length > 0) {
      this.ensureDir();
      this.rotateIfNeeded();
      fs.appendFileSync(this.filePath, `${lines.join("\n")}\n`, "utf8");
    }

    return { accepted: lines.length, dropped };
  }

  /**
   * Importa eventos históricos (p. ej. desde Cloudflare Worker) evitando duplicados por firma `(e, t, sid/pid)`.
   */
  public importEventsDeduplicated(
    rawEvents: unknown[],
    nowMs = Date.now()
  ): { imported: number; skippedDuplicates: number; invalid: number } {
    const existing = this.readAll();
    const seen = new Set<string>(
      existing.map((ev) => `${ev.e}|${ev.t}|${ev.sid || ev.pid || ev.n || ""}`)
    );

    const lines: string[] = [];
    let skippedDuplicates = 0;
    let invalid = 0;

    for (const raw of rawEvents) {
      const clean = sanitizeTelemetryEvent(raw, nowMs);
      if (!clean) {
        invalid += 1;
        continue;
      }
      const sig = `${clean.e}|${clean.t}|${clean.sid || clean.pid || clean.n || ""}`;
      if (seen.has(sig)) {
        skippedDuplicates += 1;
        continue;
      }
      seen.add(sig);
      lines.push(JSON.stringify(clean));
    }

    if (lines.length > 0) {
      this.ensureDir();
      this.rotateIfNeeded();
      fs.appendFileSync(this.filePath, `${lines.join("\n")}\n`, "utf8");
    }

    return { imported: lines.length, skippedDuplicates, invalid };
  }

  public purge(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        fs.unlinkSync(this.filePath);
      }
    } catch {
      /* ignore */
    }
  }

  private playerKeyOf(ev: TelemetryEvent): string {
    return ev.pid || ev.sid || (ev.n ? `name:${ev.n.toLowerCase()}` : "anon");
  }

  public getDashboard(daysRaw = 30, nowMs = Date.now()): TelemetryDashboard {
    const windowDays = daysRaw === 7 || daysRaw === 90 ? daysRaw : 30;
    const all = this.readAll();
    const windowStart = nowMs - windowDays * 86_400_000;
    const dayAgo = nowMs - 86_400_000;
    const activeCutoff = nowMs - 5 * 60_000; // últimos 5 min
    const todayKey = toDayKey(nowMs);

    const inWindow = all.filter((ev) => ev.t >= windowStart);

    // Primera vista histórica por jugador (para calcular jugadores nuevos y retención D+1/D+7/D+30)
    const playerFirstDay = new Map<string, string>();
    const playerDays = new Map<string, Set<string>>();
    for (const ev of all) {
      const pk = this.playerKeyOf(ev);
      const dk = toDayKey(ev.t);
      const prev = playerFirstDay.get(pk);
      if (!prev || dk < prev) playerFirstDay.set(pk, dk);
      let s = playerDays.get(pk);
      if (!s) {
        s = new Set<string>();
        playerDays.set(pk, s);
      }
      s.add(dk);
    }

    // Construir rejilla diaria completa
    const dailyMap = new Map<
      string,
      { events: number; boots: number; sids: Set<string>; players: Set<string>; newPlayers: Set<string> }
    >();
    for (let i = windowDays - 1; i >= 0; i -= 1) {
      const dk = toDayKey(nowMs - i * 86_400_000);
      dailyMap.set(dk, {
        events: 0,
        boots: 0,
        sids: new Set(),
        players: new Set(),
        newPlayers: new Set(),
      });
    }

    let eventsToday = 0;
    const sessionsTodaySet = new Set<string>();
    const totalSessionsSet = new Set<string>();
    const activePlayersSet = new Set<string>();
    const uniquePlayersSet = new Set<string>();

    const platCounts: Record<string, number> = { vr: 0, "2d": 0, hub: 0 };
    const versionCounts = new Map<string, number>();
    const familyCounts = new Map<string, { color: string; count: number }>();
    const eventTypeCounts = new Map<string, number>();
    const champMap = new Map<string, { plays: number; bestScore: number | null }>();
    const vrDurations: number[] = [];
    const fpsValues: number[] = [];
    const fpsSeries: TelemetryDashboard["fpsSeries"] = [];
    let perfSamples = 0;
    let sumActualHz = 0, cntActualHz = 0;
    let sumTargetHz = 0, cntTargetHz = 0;
    let sumCpuMs = 0, cntCpuMs = 0;
    let sumCalls = 0, cntCalls = 0;
    let sumTris = 0, cntTris = 0;
    let latestPerf: TelemetryDashboard["vrPerfSummary"]["latest"] = null;
    let errors24h = 0;

    // Mapa por jugador
    const playerAgg = new Map<
      string,
      {
        name: string;
        platform: string;
        version: string;
        sids: Set<string>;
        events: number;
        vrDurationSec: number;
        fpsSum: number;
        fpsCount: number;
        firstSeen: number;
        lastSeen: number;
      }
    >();

    for (const ev of inWindow) {
      const dk = toDayKey(ev.t);
      const pk = this.playerKeyOf(ev);
      const sid = ev.sid || `${pk}:${dk}`;

      uniquePlayersSet.add(pk);
      totalSessionsSet.add(sid);
      if (dk === todayKey) {
        eventsToday += 1;
        sessionsTodaySet.add(sid);
      }
      if (ev.t >= activeCutoff) {
        activePlayersSet.add(pk);
      }

      const bucket = dailyMap.get(dk);
      if (bucket) {
        bucket.events += 1;
        if (ev.e === "boot") bucket.boots += 1;
        bucket.sids.add(sid);
        bucket.players.add(pk);
        if (playerFirstDay.get(pk) === dk) {
          bucket.newPlayers.add(pk);
        }
      }

      const plat = ev.platform || (ev.e.startsWith("vr_") ? "vr" : "2d");
      platCounts[plat] = (platCounts[plat] ?? 0) + 1;

      if (ev.v) {
        versionCounts.set(ev.v, (versionCounts.get(ev.v) ?? 0) + 1);
      }

      const fam = familyOf(ev.e, ev.cat);
      const prevFam = familyCounts.get(fam.name) ?? { color: fam.color, count: 0 };
      prevFam.count += 1;
      familyCounts.set(fam.name, prevFam);

      eventTypeCounts.set(ev.e, (eventTypeCounts.get(ev.e) ?? 0) + 1);

      if (ev.e === "vr_end" && typeof ev.dur === "number" && ev.dur > 0) {
        vrDurations.push(ev.dur);
      }
      const isVrFpsSample =
        ev.e === "vr_ping" ||
        ev.e === "vr_end" ||
        ev.e === "stage_fps" ||
        (ev.e === "latido" && plat === "vr");
      if (typeof ev.fps === "number" && ev.fps > 0 && isVrFpsSample) {
        fpsValues.push(ev.fps);
        fpsSeries.push({
          ts: ev.t,
          fps: ev.fps,
          player: ev.n || pk.slice(0, 8),
          durMin: ev.dur ? Math.round(ev.dur / 60) : 0,
          ...(ev.xrActualHz !== undefined ? { xrActualHz: ev.xrActualHz } : {}),
          ...(ev.xrTargetHz !== undefined ? { xrTargetHz: ev.xrTargetHz } : {}),
          ...(ev.cpuMs !== undefined ? { cpuMs: ev.cpuMs } : {}),
          ...(ev.calls !== undefined ? { calls: ev.calls } : {}),
          ...(ev.tris !== undefined ? { tris: ev.tris } : {}),
          ...(ev.scale !== undefined ? { scale: ev.scale } : {}),
          ...(ev.fovea !== undefined ? { fovea: ev.fovea } : {}),
          ...(ev.tier ? { tier: ev.tier } : {}),
        });
      }
      const hasVrPerf =
        ev.e === "vr_ping" &&
        (ev.xrActualHz !== undefined ||
          ev.xrTargetHz !== undefined ||
          ev.cpuMs !== undefined ||
          ev.calls !== undefined ||
          ev.tris !== undefined ||
          ev.scale !== undefined ||
          ev.fovea !== undefined ||
          ev.tier !== undefined);
      if (hasVrPerf) {
        perfSamples += 1;
        if (ev.xrActualHz !== undefined) { sumActualHz += ev.xrActualHz; cntActualHz += 1; }
        if (ev.xrTargetHz !== undefined) { sumTargetHz += ev.xrTargetHz; cntTargetHz += 1; }
        if (ev.cpuMs !== undefined && ev.cpuMs > 0) { sumCpuMs += ev.cpuMs; cntCpuMs += 1; }
        if (ev.calls !== undefined && ev.calls > 0) { sumCalls += ev.calls; cntCalls += 1; }
        if (ev.tris !== undefined && ev.tris > 0) { sumTris += ev.tris; cntTris += 1; }
        if (!latestPerf || ev.t >= latestPerf.ts) {
          latestPerf = {
            ts: ev.t,
            player: ev.n || pk.slice(0, 8),
            fps: typeof ev.fps === "number" ? ev.fps : null,
            xrActualHz: ev.xrActualHz ?? null,
            xrTargetHz: ev.xrTargetHz ?? null,
            cpuMs: ev.cpuMs ?? null,
            calls: ev.calls ?? null,
            tris: ev.tris ?? null,
            scale: ev.scale ?? null,
            fovea: ev.fovea ?? null,
            tier: ev.tier ?? null,
          };
        }
      }

      if (ev.div && (ev.e === "carrera" || ev.e === "resultado" || ev.e === "champ_rank")) {
        const cur = champMap.get(ev.div) ?? { plays: 0, bestScore: null };
        cur.plays += 1;
        if (typeof ev.mejor === "number") {
          cur.bestScore = cur.bestScore === null ? ev.mejor : Math.max(cur.bestScore, ev.mejor);
        }
        champMap.set(ev.div, cur);
      }

      if (isErrorEvent(ev) && ev.t >= dayAgo) {
        errors24h += 1;
      }

      // Agregado por jugador
      let p = playerAgg.get(pk);
      if (!p) {
        p = {
          name: ev.n || `Jugador ${pk.slice(0, 6)}`,
          platform: plat,
          version: ev.v || "—",
          sids: new Set(),
          events: 0,
          vrDurationSec: 0,
          fpsSum: 0,
          fpsCount: 0,
          firstSeen: ev.t,
          lastSeen: ev.t,
        };
        playerAgg.set(pk, p);
      }
      if (ev.n) p.name = ev.n;
      if (ev.platform === "vr" || ev.e.startsWith("vr_")) p.platform = "vr";
      if (ev.v) p.version = ev.v;
      p.sids.add(sid);
      p.events += 1;
      if (ev.e === "vr_end" && typeof ev.dur === "number") p.vrDurationSec += ev.dur;
      if (typeof ev.fps === "number" && ev.fps > 0 && isVrFpsSample) {
        p.fpsSum += ev.fps;
        p.fpsCount += 1;
      }
      if (ev.t < p.firstSeen) p.firstSeen = ev.t;
      if (ev.t > p.lastSeen) p.lastSeen = ev.t;
    }

    // Cálculo de retención real (cohortes D+1, D+7, D+30)
    const msPerDay = 86_400_000;
    const todayStart = Date.UTC(
      new Date(nowMs).getUTCFullYear(),
      new Date(nowMs).getUTCMonth(),
      new Date(nowMs).getUTCDate()
    );
    let d1Base = 0,
      d1Hit = 0;
    let d7Base = 0,
      d7Hit = 0;
    let d30Base = 0,
      d30Hit = 0;
    for (const [pk, firstDay] of playerFirstDay) {
      const firstMs = Date.parse(`${firstDay}T00:00:00Z`);
      if (!Number.isFinite(firstMs)) continue;
      const ageDays = Math.floor((todayStart - firstMs) / msPerDay);
      const daysSet = playerDays.get(pk) ?? new Set<string>();
      if (ageDays >= 1) {
        d1Base += 1;
        if (daysSet.has(toDayKey(firstMs + msPerDay))) d1Hit += 1;
      }
      if (ageDays >= 7) {
        d7Base += 1;
        // Volvió en la ventana D+6..D+8 o exactamente D+7
        if (daysSet.has(toDayKey(firstMs + 7 * msPerDay))) d7Hit += 1;
      }
      if (ageDays >= 30) {
        d30Base += 1;
        if (daysSet.has(toDayKey(firstMs + 30 * msPerDay))) d30Hit += 1;
      }
    }

    const avgQuestFps =
      fpsValues.length > 0
        ? Math.round((fpsValues.reduce((a, b) => a + b, 0) / fpsValues.length) * 10) / 10
        : null;
    const avgVrDurationSec =
      vrDurations.length > 0
        ? Math.round(vrDurations.reduce((a, b) => a + b, 0) / vrDurations.length)
        : 0;

    const events24h = all.filter((ev) => ev.t >= dayAgo).length;
    const errorRatePct =
      events24h > 0 ? Math.round((errors24h / events24h) * 1000) / 10 : 0;

    let healthStatus: "healthy" | "warning" | "critical" = "healthy";
    if ((avgQuestFps !== null && avgQuestFps < 60) || errorRatePct >= 10) {
      healthStatus = "critical";
    } else if ((avgQuestFps !== null && avgQuestFps < 72) || errorRatePct >= 3 || errors24h >= 5) {
      healthStatus = "warning";
    }

    // Plataformas
    const totalPlat = Math.max(1, platCounts.vr + platCounts["2d"] + platCounts.hub);
    const platforms = [
      { id: "vr", label: "Meta Quest / VR", count: platCounts.vr, color: "#22d3ee" },
      { id: "2d", label: "Navegador 2D", count: platCounts["2d"], color: "#818cf8" },
      { id: "hub", label: "CrazyPP Hub", count: platCounts.hub, color: "#fbbf24" },
    ]
      .filter((p) => p.count > 0)
      .map((p) => ({ ...p, pct: Math.round((p.count / totalPlat) * 100) }));

    // Versiones ordenadas (semver más nueva primero)
    const sortedVersions = Array.from(versionCounts.entries()).sort((a, b) =>
      compareSemverDesc(a[0], b[0])
    );
    const totalVer = Math.max(
      1,
      sortedVersions.reduce((acc, [, c]) => acc + c, 0)
    );
    const versions = sortedVersions.slice(0, 8).map(([version, count], idx) => ({
      version,
      count,
      pct: Math.round((count / totalVer) * 100),
      isLatest: idx === 0,
    }));

    // Familias
    const totalInWin = Math.max(1, inWindow.length);
    const families = Array.from(familyCounts.entries())
      .map(([name, info]) => ({
        name,
        color: info.color,
        count: info.count,
        pct: Math.round((info.count / totalInWin) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    // Top eventos
    const topEvents = Array.from(eventTypeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([event, count]) => ({
        event,
        label: EVENT_LABELS[event] || event,
        count,
        color: familyOf(event).color,
      }));

    // Campeonatos
    const championships = Array.from(champMap.entries())
      .map(([name, info]) => ({ name, plays: info.plays, bestScore: info.bestScore }))
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 12);

    // Jugadores
    const players: TelemetryPlayerRow[] = Array.from(playerAgg.entries())
      .map(([playerKey, p]) => ({
        playerKey,
        name: p.name,
        platform: p.platform,
        version: p.version,
        sessions: p.sids.size,
        events: p.events,
        vrDurationSec: p.vrDurationSec,
        avgFps: p.fpsCount > 0 ? Math.round((p.fpsSum / p.fpsCount) * 10) / 10 : null,
        firstSeen: p.firstSeen,
        lastSeen: p.lastSeen,
      }))
      .sort((a, b) => b.lastSeen - a.lastSeen)
      .slice(0, 60);

    // Timeline últimos 30
    const sortedRecent = [...all].sort((a, b) => b.t - a.t);
    const timeline = sortedRecent.slice(0, 30).map((ev) => ({
      ts: ev.t,
      e: ev.e,
      phrase: describeEventEs(ev),
      color: familyOf(ev.e, ev.cat).color,
      player: ev.n || this.playerKeyOf(ev).slice(0, 8),
    }));

    // Errores últimos 25
    const errors = sortedRecent
      .filter((ev) => isErrorEvent(ev))
      .slice(0, 25)
      .map((ev) => ({
        ts: ev.t,
        e: ev.e,
        message: ev.msg || ev.motivo || describeEventEs(ev),
        player: ev.n || this.playerKeyOf(ev).slice(0, 8),
        version: ev.v || "—",
      }));

    const daily: TelemetryDailyPoint[] = Array.from(dailyMap.entries()).map(([day, b]) => ({
      day,
      events: b.events,
      boots: b.boots,
      sessions: b.sids.size,
      uniquePlayers: b.players.size,
      newPlayers: b.newPlayers.size,
    }));

    return {
      generatedAt: new Date(nowMs).toISOString(),
      windowDays,
      health: {
        status: healthStatus,
        avgFps: avgQuestFps,
        errors24h,
        errorRatePct,
        activeNow: activePlayersSet.size,
      },
      kpis: {
        totalEvents: all.length,
        eventsToday,
        sessionsToday: sessionsTodaySet.size,
        totalSessions: totalSessionsSet.size,
        uniquePlayers: uniquePlayersSet.size,
        activeNow: activePlayersSet.size,
        avgVrDurationSec,
        avgQuestFps,
        errors24h,
      },
      daily,
      retention: {
        d1Pct: d1Base > 0 ? Math.round((d1Hit / d1Base) * 100) : null,
        d7Pct: d7Base > 0 ? Math.round((d7Hit / d7Base) * 100) : null,
        d30Pct: d30Base > 0 ? Math.round((d30Hit / d30Base) * 100) : null,
        cohortSize: d1Base,
      },
      platforms,
      versions,
      families,
      topEvents,
      fpsSeries: fpsSeries.slice(-40),
      vrPerfSummary: {
        samples: perfSamples,
        avgActualHz: cntActualHz > 0 ? Math.round(sumActualHz / cntActualHz) : null,
        avgTargetHz: cntTargetHz > 0 ? Math.round(sumTargetHz / cntTargetHz) : null,
        avgCpuMs: cntCpuMs > 0 ? Math.round((sumCpuMs / cntCpuMs) * 10) / 10 : null,
        avgCalls: cntCalls > 0 ? Math.round(sumCalls / cntCalls) : null,
        avgTris: cntTris > 0 ? Math.round(sumTris / cntTris) : null,
        latest: latestPerf,
      },
      championships,
      players,
      timeline,
      errors,
    };
  }

  public getPlayerDetail(playerKey: string): TelemetryPlayerDetail | null {
    const all = this.readAll().filter((ev) => this.playerKeyOf(ev) === playerKey);
    if (all.length === 0) return null;

    all.sort((a, b) => a.t - b.t);
    const sids = new Set<string>();
    let name = `Jugador ${playerKey.slice(0, 6)}`;
    let platform = "2d";
    let version = "—";
    let vrDurationSec = 0;
    let fpsSum = 0;
    let fpsCount = 0;

    const champMap = new Map<string, { plays: number; bestScore: number | null }>();
    const fpsHistory: Array<{ ts: number; fps: number; durMin: number }> = [];
    const evCounts = new Map<string, number>();

    for (const ev of all) {
      if (ev.n) name = ev.n;
      if (ev.platform === "vr" || ev.e.startsWith("vr_")) platform = "vr";
      if (ev.v) version = ev.v;
      sids.add(ev.sid || `${playerKey}:${toDayKey(ev.t)}`);
      if (ev.e === "vr_end" && typeof ev.dur === "number") vrDurationSec += ev.dur;
      const isVrFpsSample =
        ev.e === "vr_ping" ||
        ev.e === "vr_end" ||
        ev.e === "stage_fps" ||
        (ev.e === "latido" && ev.platform === "vr");
      if (typeof ev.fps === "number" && ev.fps > 0 && isVrFpsSample) {
        fpsSum += ev.fps;
        fpsCount += 1;
        fpsHistory.push({
          ts: ev.t,
          fps: ev.fps,
          durMin: ev.dur ? Math.round(ev.dur / 60) : 0,
        });
      }
      if (ev.div) {
        const c = champMap.get(ev.div) ?? { plays: 0, bestScore: null };
        c.plays += 1;
        if (typeof ev.mejor === "number") {
          c.bestScore = c.bestScore === null ? ev.mejor : Math.max(c.bestScore, ev.mejor);
        }
        champMap.set(ev.div, c);
      }
      evCounts.set(ev.e, (evCounts.get(ev.e) ?? 0) + 1);
    }

    return {
      player: {
        playerKey,
        name,
        platform,
        version,
        sessions: sids.size,
        events: all.length,
        vrDurationSec,
        avgFps: fpsCount > 0 ? Math.round((fpsSum / fpsCount) * 10) / 10 : null,
        firstSeen: all[0].t,
        lastSeen: all[all.length - 1].t,
      },
      championships: Array.from(champMap.entries()).map(([cName, info]) => ({
        name: cName,
        plays: info.plays,
        bestScore: info.bestScore,
      })),
      fpsHistory: fpsHistory.slice(-30),
      eventBreakdown: Array.from(evCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([event, count]) => ({
          event,
          label: EVENT_LABELS[event] || event,
          count,
        })),
      recentEvents: [...all]
        .reverse()
        .slice(0, 40)
        .map((ev) => ({
          ts: ev.t,
          e: ev.e,
          phrase: describeEventEs(ev),
          version: ev.v,
        })),
    };
  }
}

export const defaultTelemetryStore = new TelemetryStore();
