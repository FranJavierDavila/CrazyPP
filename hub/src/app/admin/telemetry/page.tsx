"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type {
  TelemetryDashboard,
  TelemetryDailyPoint,
  TelemetryPlayerDetail,
} from "@/lib/telemetry-store";
import type { ServerMetricsSnapshot } from "@/lib/server-metrics";
import type { QuestBenchmarkReport } from "@/lib/broadcast-types";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  DownloadCloud,
  Gamepad2,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";

interface HubFunnel {
  betaTotal: number;
  betaActive: number;
  contactTotal: number;
  contactNew: number;
  accountsTotal: number;
  accountsActive: number;
  linkedVrProfiles: number;
  clubsTotal: number;
  clubMemberships: number;
  openReports: number;
  replaysCount: number;
  highlightsCount: number;
  liveBroadcastRooms: number;
}

interface TelemetryApiResponse {
  ok: boolean;
  days: number;
  telemetry: TelemetryDashboard;
  serverMetrics: ServerMetricsSnapshot;
  funnel: HubFunnel;
  questBenchmarks: QuestBenchmarkReport[];
}

function fmtNum(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("es-ES").format(n);
}

function fmtDur(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  return `${(s / 3600).toFixed(1).replace(".", ",")} h`;
}

function fmtDateTime(ts: number): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("es-ES", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtAgo(ts: number): string {
  if (!ts) return "—";
  const d = Math.max(0, Date.now() - ts) / 1000;
  if (d < 60) return "ahora";
  if (d < 3600) return `hace ${Math.round(d / 60)} min`;
  if (d < 86400) return `hace ${Math.round(d / 3600)} h`;
  return `hace ${Math.round(d / 86400)} d`;
}

function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ActivitySvgChart({ daily }: { daily: TelemetryDailyPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!daily.length) {
    return <p className="py-10 text-center text-xs text-slate-400">Sin datos diarios todavía.</p>;
  }

  const W = 760;
  const H = 220;
  const mL = 42;
  const mR = 14;
  const mT = 18;
  const mB = 30;
  const plotW = W - mL - mR;
  const plotH = H - mT - mB;
  const maxEv = Math.max(1, ...daily.map((d) => Math.max(d.events, d.sessions)));
  const step = daily.length > 1 ? plotW / (daily.length - 1) : 0;
  const xAt = (i: number) => mL + (daily.length > 1 ? i * step : plotW / 2);
  const yAt = (v: number) => mT + (1 - v / maxEv) * plotH;
  const barW = Math.max(4, Math.min(20, step * 0.44));

  const linePts = daily.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.events).toFixed(1)}`).join(" ");
  const areaD = `M${xAt(0).toFixed(1)},${H - mB} L${linePts.split(" ").join(" L")} L${xAt(daily.length - 1).toFixed(1)},${H - mB} Z`;
  const labelEvery = Math.max(1, Math.ceil(daily.length / 7));
  const hovered = hoverIdx !== null ? daily[hoverIdx] : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400/70" />
            Sesiones diarias
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Eventos totales
          </span>
        </div>
        {hovered ? (
          <span className="rounded-lg border border-cyan-400/35 bg-slate-900 px-2.5 py-0.5 text-cyan-200 font-medium">
            {hovered.day}: <b>{fmtNum(hovered.events)}</b> eventos ·{" "}
            <b>{fmtNum(hovered.sessions)}</b> sesiones · <b>{fmtNum(hovered.uniquePlayers)}</b>{" "}
            jugadores ({fmtNum(hovered.newPlayers)} nuevos)
          </span>
        ) : (
          <span>Pasa el ratón por cualquier día para ver el detalle</span>
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Actividad diaria">
        <defs>
          <linearGradient id="telAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((f) => {
          const y = yAt(maxEv * f);
          return (
            <g key={f}>
              <line
                x1={mL}
                x2={W - mR}
                y1={y}
                y2={y}
                stroke="rgba(148,163,184,0.14)"
                strokeDasharray="3 4"
              />
              <text x={mL - 7} y={y + 3} textAnchor="end" fontSize="10" fill="#64748b">
                {fmtNum(Math.round(maxEv * f))}
              </text>
            </g>
          );
        })}

        {daily.map((d, i) => {
          const bTop = yAt(d.sessions);
          const bH = Math.max(0, H - mB - bTop);
          return (
            <rect
              key={`bar-${d.day}`}
              x={xAt(i) - barW / 2}
              y={bTop}
              width={barW}
              height={bH}
              rx={3}
              fill={hoverIdx === i ? "#22d3ee" : "rgba(34,211,238,0.38)"}
            />
          );
        })}

        <path d={areaD} fill="url(#telAreaGrad)" />
        <polyline
          points={linePts}
          fill="none"
          stroke="#fbbf24"
          strokeWidth={2.4}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {daily.map((d, i) => (
          <g
            key={`pt-${d.day}`}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-pointer"
          >
            <rect
              x={xAt(i) - Math.max(10, step / 2)}
              y={mT}
              width={Math.max(20, step || 24)}
              height={plotH}
              fill="transparent"
            />
            <circle
              cx={xAt(i)}
              cy={yAt(d.events)}
              r={hoverIdx === i ? 5 : 2.8}
              fill="#fbbf24"
              stroke="#020617"
              strokeWidth={1.4}
            />
            {(i % labelEvery === 0 || i === daily.length - 1) && (
              <text
                x={xAt(i)}
                y={H - 8}
                textAnchor="middle"
                fontSize="10"
                fill={hoverIdx === i ? "#e2e8f0" : "#64748b"}
              >
                {d.day.slice(5)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function FpsSvgChart({
  series,
}: {
  series: TelemetryDashboard["fpsSeries"];
}) {
  if (!series.length) {
    return (
      <p className="py-8 text-center text-xs text-slate-400">
        Aún no hay muestras de FPS recibidas desde Meta Quest.
      </p>
    );
  }
  const W = 640;
  const H = 175;
  const mL = 38;
  const mR = 14;
  const mT = 16;
  const mB = 24;
  const lo = Math.min(45, Math.floor(Math.min(...series.map((s) => s.fps)) - 5));
  const hi = Math.max(120, Math.ceil(Math.max(...series.map((s) => s.fps)) + 5));
  const xAt = (i: number) =>
    mL + (series.length > 1 ? (i / (series.length - 1)) * (W - mL - mR) : (W - mL - mR) / 2);
  const yAt = (fps: number) => mT + (1 - (fps - lo) / Math.max(1, hi - lo)) * (H - mT - mB);
  const pts = series.map((s, i) => `${xAt(i).toFixed(1)},${yAt(s.fps).toFixed(1)}`).join(" ");
  const y72 = yAt(72);
  const y90 = yAt(90);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="FPS en Meta Quest">
      {[lo, 72, 90, hi].map((v) => {
        const y = yAt(v);
        const is90 = v === 90;
        const is72 = v === 72;
        return (
          <g key={v}>
            <line
              x1={mL}
              x2={W - mR}
              y1={y}
              y2={y}
              stroke={
                is90
                  ? "rgba(34,211,238,0.65)"
                  : is72
                    ? "rgba(52,211,153,0.55)"
                    : "rgba(148,163,184,0.14)"
              }
              strokeDasharray={is90 || is72 ? "5 4" : "3 4"}
              strokeWidth={is90 || is72 ? 1.4 : 1}
            />
            <text
              x={mL - 6}
              y={y + 3}
              textAnchor="end"
              fontSize="10"
              fill={is90 ? "#22d3ee" : is72 ? "#34d399" : "#64748b"}
            >
              {v}
            </text>
          </g>
        );
      })}
      <text x={W - mR - 4} y={y90 - 4} textAnchor="end" fontSize="9.5" fill="#22d3ee">
        Objetivo Quest 3 (90 FPS)
      </text>
      <text x={W - mR - 4} y={y72 + 11} textAnchor="end" fontSize="9" fill="#34d399">
        Piso fluido (72 FPS)
      </text>

      <polyline
        points={pts}
        fill="none"
        stroke="#22d3ee"
        strokeWidth={2.3}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {series.map((s, i) => {
        const extra: string[] = [];
        if (s.xrActualHz || s.xrTargetHz) extra.push(`${s.xrActualHz ?? "—"}/${s.xrTargetHz ?? "—"} Hz`);
        if (typeof s.cpuMs === "number" && s.cpuMs > 0) extra.push(`${s.cpuMs} ms`);
        if (typeof s.calls === "number" && s.calls > 0) extra.push(`${s.calls} calls`);
        if (typeof s.tris === "number" && s.tris > 0) extra.push(`${Math.round(s.tris / 1000)}k tris`);
        if (s.tier) extra.push(s.tier);
        if (typeof s.scale === "number") extra.push(`${s.scale.toFixed(2)}×`);
        if (typeof s.fovea === "number") extra.push(`ffr ${s.fovea.toFixed(2)}`);
        return (
          <circle
            key={`${s.ts}-${i}`}
            cx={xAt(i)}
            cy={yAt(s.fps)}
            r={3.2}
            fill={s.fps >= 88 ? "#22d3ee" : s.fps >= 72 ? "#34d399" : s.fps >= 60 ? "#fbbf24" : "#f87171"}
            stroke="#020617"
            strokeWidth={1.2}
          >
            <title>
              {`${s.player} · ${s.fps} FPS${extra.length ? ` · ${extra.join(" · ")}` : ""} · ${fmtDateTime(s.ts)}`}
            </title>
          </circle>
        );
      })}
    </svg>
  );
}

function DonutSvg({
  items,
  centerTop,
  centerSub,
}: {
  items: Array<{ label: string; value: number; pct: number; color: string; badge?: string }>;
  centerTop: string;
  centerSub: string;
}) {
  const total = items.reduce((a, b) => a + b.value, 0);
  if (!total) {
    return <p className="py-6 text-center text-xs text-slate-400">Sin datos todavía.</p>;
  }
  const R = 50;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 136 136" className="w-32 h-32 shrink-0" role="img" aria-label={centerSub}>
        <circle r={R} cx={68} cy={68} fill="none" stroke="rgba(15,23,42,0.9)" strokeWidth={16} />
        {items.map((it) => {
          const frac = it.value / total;
          const len = frac * C;
          const seg = (
            <circle
              key={it.label}
              r={R}
              cx={68}
              cy={68}
              fill="none"
              stroke={it.color}
              strokeWidth={16}
              strokeDasharray={`${Math.max(0, len - 1.5)} ${C - len + 1.5}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 68 68)"
            >
              <title>{`${it.label}: ${fmtNum(it.value)} (${it.pct}%)`}</title>
            </circle>
          );
          offset += len;
          return seg;
        })}
        <text x={68} y={64} textAnchor="middle" fontSize="19" fontWeight="800" fill="#f8fafc">
          {centerTop}
        </text>
        <text x={68} y={81} textAnchor="middle" fontSize="9.5" fill="#94a3b8">
          {centerSub}
        </text>
      </svg>

      <div className="flex-1 min-w-[160px] space-y-2 text-xs">
        {items.map((it) => (
          <div key={it.label} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: it.color }}
              />
              <span className="truncate text-slate-200 font-medium">{it.label}</span>
              {it.badge && (
                <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-amber-400/20 text-amber-200">
                  {it.badge}
                </span>
              )}
            </div>
            <span className="font-mono text-slate-400 shrink-0">
              {fmtNum(it.value)} · {it.pct}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const VERSION_COLORS = ["#34d399", "#fbbf24", "#fb923c", "#f87171", "#a78bfa", "#64748b"];

export default function AdminTelemetryPage() {
  const [token, setToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [data, setData] = useState<TelemetryApiResponse | null>(null);

  const [selectedPlayer, setSelectedPlayer] = useState<TelemetryPlayerDetail | null>(null);
  const [loadingPlayer, setLoadingPlayer] = useState(false);

  const [workerUrl, setWorkerUrl] = useState(
    "https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele"
  );
  const [workerKey, setWorkerKey] = useState("");
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const fetchDashboard = useCallback(async (activeToken: string, activeDays: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/telemetry?days=${activeDays}`, {
        headers: { Authorization: `Bearer ${activeToken}` },
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setError("Token de administración inválido o no autorizado.");
        return;
      }
      const json = (await res.json()) as TelemetryApiResponse;
      setData(json);
      setAuthenticated(true);
    } catch {
      setError("Error de red consultando el panel de telemetría.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated || !autoRefresh || !token) return;
    const id = setInterval(() => {
      void fetchDashboard(token, days);
    }, 30_000);
    return () => clearInterval(id);
  }, [authenticated, autoRefresh, token, days, fetchDashboard]);

  function handleLogin(e: FormEvent) {
    e.preventDefault();
    void fetchDashboard(token, days);
  }

  async function openPlayerModal(playerKey: string) {
    setLoadingPlayer(true);
    try {
      const res = await fetch(
        `/api/admin/telemetry?player=${encodeURIComponent(playerKey)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const json = (await res.json()) as { playerDetail?: TelemetryPlayerDetail };
        if (json.playerDetail) setSelectedPlayer(json.playerDetail);
      }
    } finally {
      setLoadingPlayer(false);
    }
  }

  async function handleImportWorker(e: FormEvent) {
    e.preventDefault();
    setImporting(true);
    setImportStatus(null);
    try {
      const res = await fetch("/api/admin/telemetry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "import_worker", workerUrl, workerKey }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        imported?: number;
        skippedDuplicates?: number;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setImportStatus(`Error: ${json.error || "no se pudo importar"}`);
      } else {
        setImportStatus(
          `Importados ${json.imported ?? 0} eventos históricos (${json.skippedDuplicates ?? 0} duplicados omitidos).`
        );
        void fetchDashboard(token, days);
      }
    } catch {
      setImportStatus("Error de red durante la importación.");
    } finally {
      setImporting(false);
    }
  }

  const tel = data?.telemetry;
  const srv = data?.serverMetrics;
  const funnel = data?.funnel;
  const hitsTotal = (srv?.hitsAccepted ?? 0) + (srv?.hitsRejected ?? 0);
  const hitsOkPct = hitsTotal > 0 ? Math.round(((srv?.hitsAccepted ?? 0) / hitsTotal) * 100) : 100;
  const outdatedVersions = (tel?.versions ?? []).filter((v) => !v.isLatest);

  return (
    <main className="min-h-screen px-4 py-10 sm:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-4 text-xs mb-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a CrazyPP Hub
            </Link>
            <Link href="/admin/beta" className="font-semibold text-amber-300 hover:text-amber-200">
              Admin Beta y Contacto →
            </Link>
            <Link href="/admin/users" className="font-semibold text-amber-300 hover:text-amber-200">
              Admin Usuarios →
            </Link>
            <Link href="/admin/clubs" className="font-semibold text-amber-300 hover:text-amber-200">
              Admin Clubes →
            </Link>
            <Link
              href="/admin/competitions"
              className="font-semibold text-amber-300 hover:text-amber-200"
            >
              Admin Competiciones →
            </Link>
            <Link
              href="/admin/announcements"
              className="font-semibold text-cyan-300 hover:text-cyan-200"
            >
              Admin Anuncios →
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Activity className="h-6 w-6 text-emerald-300" />
            Administración · Telemetría Unificada CrazyPP
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Un único cuadro de mando: Juego VR (Meta Quest), Servidor Autoritativo v2 y Ecosistema Hub.
          </p>
        </div>

        {authenticated && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-white/15 bg-slate-900 p-0.5 text-xs">
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDays(d);
                    void fetchDashboard(token, d);
                  }}
                  className={`rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                    days === d ? "bg-cyan-400 text-slate-950" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="accent-cyan-400"
              />
              Auto 30s
            </label>
            <button
              type="button"
              onClick={() => void fetchDashboard(token, days)}
              disabled={loading}
              className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </button>
          </div>
        )}
      </div>

      {!authenticated ? (
        <form onSubmit={handleLogin} className="cpp-glass max-w-md rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <Lock className="h-4 w-4" />
            Área restringida (HUB_ADMIN_TOKEN)
          </div>
          <p className="text-xs text-slate-300">
            Introduce el mismo token de administración configurado en{" "}
            <code className="text-cyan-300">HUB_ADMIN_TOKEN</code> para consultar la telemetría
            unificada del juego VR, el servidor autoritativo y el Hub.
          </p>
          <input
            type="password"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Token de administración"
            className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
          />
          {error && <p className="text-xs text-rose-300">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="cpp-focus-ring w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            {loading ? "Verificando…" : "Acceder a Telemetría"}
          </button>
        </form>
      ) : tel && srv && funnel ? (
        <div className="space-y-6">
          {/* 1. SEMÁFORO DE SALUD GLOBAL */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-300 shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-emerald-200/80">
                  Receptor Hub
                </p>
                <p className="text-sm font-extrabold text-white">
                  Activo · {fmtNum(tel.kpis.totalEvents)} eventos
                </p>
              </div>
            </div>

            <div
              className={`rounded-2xl border p-3.5 flex items-center gap-3 ${
                srv.reachable
                  ? "border-emerald-400/30 bg-emerald-500/10"
                  : "border-amber-400/30 bg-amber-500/10"
              }`}
            >
              <Server
                className={`h-5 w-5 shrink-0 ${
                  srv.reachable ? "text-emerald-300" : "text-amber-300"
                }`}
              />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-300">
                  Servidor VR v2
                </p>
                <p className="text-sm font-extrabold text-white">
                  {srv.reachable
                    ? `Online · ${srv.roomsActive} salas · ${srv.cpuPct}% CPU`
                    : "Sin respuesta local (:2567)"}
                </p>
              </div>
            </div>

            <div
              className={`rounded-2xl border p-3.5 flex items-center gap-3 ${
                tel.health.avgFps === null
                  ? "border-white/15 bg-slate-900/70"
                  : tel.health.avgFps >= 72
                    ? "border-emerald-400/30 bg-emerald-500/10"
                    : tel.health.avgFps >= 60
                      ? "border-amber-400/30 bg-amber-500/10"
                      : "border-rose-400/35 bg-rose-500/10"
              }`}
            >
              <Gamepad2 className="h-5 w-5 text-cyan-300 shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-300">
                  Fluidez Meta Quest
                </p>
                <p className="text-sm font-extrabold text-white">
                  {tel.health.avgFps !== null
                    ? `${tel.health.avgFps} FPS medios ${tel.health.avgFps >= 72 ? "(Óptimo)" : "(Vigilar)"}`
                    : "Sin muestras VR aún"}
                </p>
              </div>
            </div>

            <div
              className={`rounded-2xl border p-3.5 flex items-center gap-3 ${
                tel.health.errors24h === 0
                  ? "border-emerald-400/30 bg-emerald-500/10"
                  : tel.health.errors24h < 5
                    ? "border-amber-400/30 bg-amber-500/10"
                    : "border-rose-400/35 bg-rose-500/10"
              }`}
            >
              <AlertTriangle
                className={`h-5 w-5 shrink-0 ${
                  tel.health.errors24h === 0
                    ? "text-emerald-300"
                    : tel.health.errors24h < 5
                      ? "text-amber-300"
                      : "text-rose-300"
                }`}
              />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-300">
                  Errores (últimas 24h)
                </p>
                <p className="text-sm font-extrabold text-white">
                  {fmtNum(tel.health.errors24h)} ({tel.health.errorRatePct}%)
                </p>
              </div>
            </div>
          </div>

          {/* 2. 6 TARJETAS KPI EJECUTIVAS */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                label: "Eventos hoy",
                value: fmtNum(tel.kpis.eventsToday),
                sub: `Total: ${fmtNum(tel.kpis.totalEvents)}`,
                accent: "text-cyan-300",
              },
              {
                label: "Sesiones hoy",
                value: fmtNum(tel.kpis.sessionsToday),
                sub: `${fmtNum(tel.kpis.totalSessions)} en ${days}d`,
                accent: "text-amber-300",
              },
              {
                label: "Jugadores únicos",
                value: fmtNum(tel.kpis.uniquePlayers),
                sub: `${fmtNum(tel.kpis.activeNow)} activos (5 min)`,
                accent: "text-white",
              },
              {
                label: "Sesión VR media",
                value: tel.kpis.avgVrDurationSec > 0 ? fmtDur(tel.kpis.avgVrDurationSec) : "—",
                sub: "Duración con casco",
                accent: "text-emerald-300",
              },
              {
                label: "Online Servidor v2",
                value: fmtNum(srv.wsConnections),
                sub: `${fmtNum(srv.rtcConnections)} WebRTC · ${fmtNum(srv.roomsActive)} salas`,
                accent: "text-indigo-300",
              },
              {
                label: "Cuentas Hub",
                value: fmtNum(funnel.accountsTotal),
                sub: `${fmtNum(funnel.linkedVrProfiles)} vinculadas Quest`,
                accent: "text-rose-300",
              },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 space-y-1"
              >
                <p className="text-[11px] uppercase tracking-wider text-slate-400">{k.label}</p>
                <p className={`text-2xl font-extrabold tabular-nums ${k.accent}`}>{k.value}</p>
                <p className="text-[11px] text-slate-400">{k.sub}</p>
              </div>
            ))}
          </div>

          {/* 3. GRÁFICA DE ACTIVIDAD DIARIA */}
          <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Actividad diaria ({days} días)
              </h2>
              <p className="text-xs text-slate-400">
                Sesiones arrancadas por día (barras cian) frente al volumen total de eventos del
                juego (curva ámbar).
              </p>
            </div>
            <ActivitySvgChart daily={tel.daily} />
          </section>

          {/* 4. MONITOR EN VIVO SERVIDOR AUTORITATIVO v2 + EMBUDO HUB */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-cyan-300" />
                  Servidor Autoritativo v2 (Tiempo Real)
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    srv.reachable
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/35"
                      : "bg-amber-500/20 text-amber-200 border border-amber-400/35"
                  }`}
                >
                  {srv.reachable ? "CONECTADO" : "OFFLINE"}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <p className="text-slate-400">Salas / Sesiones</p>
                  <p className="text-lg font-extrabold text-white mt-0.5">
                    {srv.roomsActive} / {srv.sessionsActive}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <p className="text-slate-400">Tick avg / p99</p>
                  <p className="text-lg font-extrabold text-cyan-300 mt-0.5">
                    {srv.tickAvgMs} / {srv.tickP99Ms} ms
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <p className="text-slate-400">Event Loop p99</p>
                  <p className="text-lg font-extrabold text-white mt-0.5">
                    {srv.eventLoopLagP99Ms} ms
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <p className="text-slate-400">CPU Proceso</p>
                  <p className="text-lg font-extrabold text-amber-300 mt-0.5">{srv.cpuPct}%</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <p className="text-slate-400">RAM RSS / Heap</p>
                  <p className="text-lg font-extrabold text-white mt-0.5">
                    {srv.rssMb} / {srv.heapUsedMb} MB
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <p className="text-slate-400">Tráfico In / Out</p>
                  <p className="text-sm font-extrabold text-slate-200 mt-1">
                    {fmtBytes(srv.bytesIn)} / {fmtBytes(srv.bytesOut)}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">
                    Integridad de golpes autoritativos ({hitsOkPct}% aceptados)
                  </span>
                  <span className="text-slate-400 font-mono">
                    OK {fmtNum(srv.hitsAccepted)} · Rechazados {fmtNum(srv.hitsRejected)} · Resyncs{" "}
                    {fmtNum(srv.resyncsSent)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                    style={{ width: `${hitsOkPct}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Embudo de captación y comunidad Hub */}
            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                  <Users className="h-4 w-4 text-amber-300" />
                  Embudo del Ecosistema CrazyPP Hub
                </h2>
                <span className="text-[11px] text-slate-400">
                  Salas Broadcast 3D: <b className="text-cyan-300">{funnel.liveBroadcastRooms}</b>
                </span>
              </div>

              <div className="space-y-3 text-xs">
                {[
                  {
                    label: "Solicitudes Beta registradas",
                    val: funnel.betaTotal,
                    extra: `${funnel.betaActive} activas · ${funnel.contactNew} contactos nuevos`,
                    color: "from-amber-500 to-amber-300",
                  },
                  {
                    label: "Cuentas globales creadas",
                    val: funnel.accountsTotal,
                    extra: `${funnel.accountsActive} activas`,
                    color: "from-cyan-500 to-cyan-300",
                  },
                  {
                    label: "Perfiles Meta Quest vinculados (QR)",
                    val: funnel.linkedVrProfiles,
                    extra: "Sincronizados con la cuenta web",
                    color: "from-emerald-500 to-emerald-300",
                  },
                  {
                    label: "Clubes y miembros",
                    val: funnel.clubMemberships,
                    extra: `${funnel.clubsTotal} clubes · ${funnel.openReports} reportes abiertos`,
                    color: "from-indigo-500 to-violet-400",
                  },
                  {
                    label: "Repeticiones 3D y Highlights",
                    val: funnel.replaysCount + funnel.highlightsCount,
                    extra: `${funnel.replaysCount} replays · ${funnel.highlightsCount} highlights`,
                    color: "from-rose-500 to-pink-400",
                  },
                ].map((row, _, arr) => {
                  const maxV = Math.max(1, ...arr.map((x) => x.val));
                  const pct = Math.max(4, Math.round((row.val / maxV) * 100));
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">{row.label}</span>
                        <span className="text-slate-400">
                          <b className="text-white font-mono">{fmtNum(row.val)}</b> · {row.extra}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-white/10">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${row.color}`}
                          style={{ width: `${row.val === 0 ? 2 : pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* 5. RENDIMIENTO QUEST FPS + RETENCIÓN COHORTES */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <section className="lg:col-span-2 rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                  Rendimiento en Meta Quest (FPS por pulso VR)
                </h2>
                <p className="text-xs text-slate-400">
                  Puntos verdes ≥ 72 FPS (fluidez ideal en Quest), ámbar 60–71 FPS, rojos &lt; 60 FPS.
                </p>
              </div>
              <FpsSvgChart series={tel.fpsSeries} />
              {tel.vrPerfSummary && tel.vrPerfSummary.samples > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-white/10 text-xs">
                  <div className="rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Hz real / obj</p>
                    <p className="font-mono font-bold text-cyan-200 mt-0.5">
                      {tel.vrPerfSummary.avgActualHz ?? "—"} / {tel.vrPerfSummary.avgTargetHz ?? "—"} Hz
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">CPU frame</p>
                    <p className="font-mono font-bold text-emerald-200 mt-0.5">
                      {tel.vrPerfSummary.avgCpuMs !== null ? `${tel.vrPerfSummary.avgCpuMs} ms` : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Draw calls</p>
                    <p className="font-mono font-bold text-white mt-0.5">
                      {fmtNum(tel.vrPerfSummary.avgCalls)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Triángulos</p>
                    <p className="font-mono font-bold text-white mt-0.5">
                      {fmtNum(tel.vrPerfSummary.avgTris)}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Último visor</p>
                    <p className="font-mono font-bold text-amber-200 mt-0.5 truncate">
                      {tel.vrPerfSummary.latest
                        ? `${tel.vrPerfSummary.latest.tier ?? "vr"} · ${tel.vrPerfSummary.latest.scale !== null ? `${tel.vrPerfSummary.latest.scale.toFixed(2)}×` : "—"} · ffr ${tel.vrPerfSummary.latest.fovea !== null ? tel.vrPerfSummary.latest.fovea.toFixed(2) : "—"}`
                        : "—"}
                    </p>
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-4">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                  Retención de Jugadores
                </h2>
                <p className="text-xs text-slate-400">
                  Porcentaje que vuelve a jugar tras su primera sesión (cohorte: {tel.retention.cohortSize}).
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2.5 pt-2">
                {[
                  { k: "D+1", v: tel.retention.d1Pct, c: "text-cyan-300" },
                  { k: "D+7", v: tel.retention.d7Pct, c: "text-indigo-300" },
                  { k: "D+30", v: tel.retention.d30Pct, c: "text-emerald-300" },
                ].map((r) => (
                  <div
                    key={r.k}
                    className="rounded-xl border border-white/10 bg-slate-900/80 p-3 text-center"
                  >
                    <p className={`text-2xl font-extrabold tabular-nums ${r.c}`}>
                      {r.v !== null ? `${r.v}%` : "—"}
                    </p>
                    <p className="text-[11px] uppercase tracking-wider text-slate-400 mt-1">
                      {r.k}
                    </p>
                  </div>
                ))}
              </div>
              {data.questBenchmarks.length > 0 && (
                <div className="pt-2 border-t border-white/10 text-xs space-y-1">
                  <p className="font-bold text-cyan-200">
                    Benchmarks Quest Live ({data.questBenchmarks.length})
                  </p>
                  {data.questBenchmarks.slice(0, 3).map((b, idx) => (
                    <div key={idx} className="flex justify-between text-slate-300 font-mono">
                      <span>{b.mode}</span>
                      <span>
                        {b.fpsAvg.toFixed(0)} FPS · {b.bandwidthKbps.toFixed(1)} kbps
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 6. DONUTS: PLATAFORMAS Y VERSIONES */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Plataformas de acceso
              </h2>
              <DonutSvg
                items={tel.platforms.map((p) => ({
                  label: p.label,
                  value: p.count,
                  pct: p.pct,
                  color: p.color,
                }))}
                centerTop={fmtNum(tel.kpis.totalSessions)}
                centerSub="sesiones"
              />
            </section>

            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                  Versiones activas del juego
                </h2>
                {outdatedVersions.length > 0 && (
                  <span className="rounded-full bg-amber-400/20 border border-amber-400/35 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                    {outdatedVersions.length} versión(es) obsoleta(s) detectada(s)
                  </span>
                )}
              </div>
              <DonutSvg
                items={tel.versions.map((v, i) => ({
                  label: v.version,
                  value: v.count,
                  pct: v.pct,
                  color: VERSION_COLORS[i % VERSION_COLORS.length],
                  badge: v.isLatest ? undefined : "Caché vieja",
                }))}
                centerTop={tel.versions[0]?.version.slice(0, 8) || "—"}
                centerSub="última"
              />
            </section>
          </div>

          {/* 7. FAMILIAS DE EVENTOS + CAMPEONATOS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                ¿Qué ocurre dentro del juego? (Top eventos)
              </h2>
              {tel.topEvents.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">Sin eventos registrados aún.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {tel.topEvents.map((ev) => {
                    const max = Math.max(1, tel.topEvents[0].count);
                    const pct = Math.max(3, Math.round((ev.count / max) * 100));
                    return (
                      <div key={ev.event} className="grid grid-cols-[160px_1fr_54px] items-center gap-3">
                        <span className="truncate text-slate-200" title={ev.event}>
                          {ev.label}
                        </span>
                        <div className="h-3 rounded-full bg-slate-900 overflow-hidden border border-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: ev.color }}
                          />
                        </div>
                        <span className="text-right font-mono text-slate-300">
                          {fmtNum(ev.count)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Campeonatos y divisiones más jugados
              </h2>
              {tel.championships.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">
                  Aún no hay partidas de campeonato registradas en esta ventana.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {tel.championships.map((c) => {
                    const max = Math.max(1, tel.championships[0].plays);
                    const pct = Math.max(4, Math.round((c.plays / max) * 100));
                    return (
                      <div key={c.name} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="font-semibold text-white">{c.name}</span>
                          <span className="text-slate-400 font-mono">
                            {fmtNum(c.plays)} partidas
                            {c.bestScore !== null ? ` · Récord ${fmtNum(c.bestScore)}` : ""}
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden border border-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* 8. TABLA DE JUGADORES */}
          <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Jugadores registrados ({tel.players.length})
              </h2>
              <p className="text-xs text-slate-400">
                Haz clic en cualquier fila para abrir su ficha completa (sesiones, FPS y eventos).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-white/10 bg-slate-900/70 text-slate-300">
                  <tr>
                    <th className="px-3 py-2.5">Jugador</th>
                    <th className="px-3 py-2.5">Plataforma</th>
                    <th className="px-3 py-2.5">Versión</th>
                    <th className="px-3 py-2.5 text-right">Sesiones</th>
                    <th className="px-3 py-2.5 text-right">Eventos</th>
                    <th className="px-3 py-2.5 text-right">FPS medio</th>
                    <th className="px-3 py-2.5 text-right">Última actividad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {tel.players.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                        Sin jugadores en telemetría todavía.
                      </td>
                    </tr>
                  ) : (
                    tel.players.map((p) => (
                      <tr
                        key={p.playerKey}
                        onClick={() => void openPlayerModal(p.playerKey)}
                        className="hover:bg-cyan-500/10 cursor-pointer transition"
                      >
                        <td className="px-3 py-2.5 font-semibold text-white">{p.name}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              p.platform === "vr"
                                ? "bg-cyan-500/20 text-cyan-200"
                                : "bg-slate-800 text-slate-300"
                            }`}
                          >
                            {p.platform}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-300">
                          {p.version}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmtNum(p.sessions)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmtNum(p.events)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {p.avgFps !== null ? (
                            <span
                              className={
                                p.avgFps >= 72
                                  ? "text-emerald-300"
                                  : p.avgFps >= 60
                                    ? "text-amber-300"
                                    : "text-rose-300"
                              }
                            >
                              {p.avgFps}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-slate-400">
                          {fmtAgo(p.lastSeen)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 9. TIMELINE + ERRORES */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Últimos acontecimientos
              </h2>
              {tel.timeline.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">Sin eventos recientes.</p>
              ) : (
                <ul className="divide-y divide-white/8 text-xs max-h-80 overflow-y-auto pr-1">
                  {tel.timeline.map((ev, i) => (
                    <li key={`${ev.ts}-${i}`} className="py-2 flex items-start gap-2.5">
                      <span
                        className="mt-1.5 h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color }}
                      />
                      <span className="text-slate-200 flex-1">{ev.phrase}</span>
                      <span className="text-slate-500 shrink-0">{fmtAgo(ev.ts)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-300" />
                Errores y alertas ({tel.errors.length})
              </h2>
              {tel.errors.length === 0 ? (
                <p className="text-xs text-emerald-300 py-4">
                  Sin errores registrados en el juego. Todo limpio.
                </p>
              ) : (
                <ul className="divide-y divide-white/8 text-xs max-h-80 overflow-y-auto pr-1">
                  {tel.errors.map((err, i) => (
                    <li key={`${err.ts}-${i}`} className="py-2 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-rose-300">{err.e}</span>
                        <span className="text-slate-500">
                          {err.version} · {fmtAgo(err.ts)}
                        </span>
                      </div>
                      <p className="text-slate-300">{err.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* 10. INTEGRACIÓN VR + IMPORTADOR HISTÓRICO */}
          <details className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-xs text-slate-300">
            <summary className="cursor-pointer font-bold text-cyan-200 flex items-center gap-2">
              <DownloadCloud className="h-4 w-4" />
              Conectar juego VR a este receptor / Importar histórico desde Cloudflare Worker
            </summary>
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="font-bold text-white">Conexión automática desde el Hub y juego VR</p>
                <p>
                  El Hub activa automáticamente <code className="text-cyan-300">pp_tel_endpoint</code>{" "}
                  en <code className="text-slate-200">localStorage</code> para todos los jugadores que
                  entran desde <code className="text-cyan-300">crazypp.kendra.es</code> (sin tocar{" "}
                  <code className="text-slate-200">game.html</code>).
                </p>
                <p className="text-slate-400">
                  Endpoint base <code className="text-cyan-300">PP_TEL</code> (recibe lotes en{" "}
                  <code>/eventos</code>):
                </p>
                <code className="block rounded-lg bg-slate-950 border border-white/10 px-3 py-2 text-cyan-300">
                  https://crazypp.kendra.es/api/telemetry
                </code>
                <p className="text-slate-400">
                  Para instalaciones PWA que abran <code>/play/</code> sin pasar por el Hub, basta
                  incluir en la próxima build del juego:{" "}
                  <code className="text-amber-200">
                    window.PP_TEL = &#123; endpoint: &apos;https://crazypp.kendra.es/api/telemetry&apos;, clave: &apos;&apos; &#125;;
                  </code>
                </p>
              </div>

              <form onSubmit={handleImportWorker} className="space-y-2.5">
                <p className="font-bold text-white">
                  Importar histórico del Worker Cloudflare (1 clic, sin duplicados)
                </p>
                <input
                  type="url"
                  value={workerUrl}
                  onChange={(e) => setWorkerUrl(e.target.value)}
                  placeholder="URL del Worker /api/tele"
                  className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  type="password"
                  value={workerKey}
                  onChange={(e) => setWorkerKey(e.target.value)}
                  placeholder="Clave de lectura del antiguo Worker"
                  className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={importing || !workerKey.trim()}
                  className="rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 disabled:opacity-45 cursor-pointer"
                >
                  {importing ? "Importando…" : "Importar histórico al Hub"}
                </button>
                {importStatus && <p className="text-amber-200">{importStatus}</p>}
              </form>
            </div>
          </details>
        </div>
      ) : null}

      {/* Modal Ficha de Jugador */}
      {(selectedPlayer || loadingPlayer) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          onClick={() => setSelectedPlayer(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-white/15 bg-slate-900 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {loadingPlayer || !selectedPlayer ? (
              <p className="py-10 text-center text-sm text-slate-300">Cargando ficha del jugador…</p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-extrabold text-white">
                      {selectedPlayer.player.name}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono">
                      ID: {selectedPlayer.player.playerKey} · {selectedPlayer.player.platform.toUpperCase()} · v
                      {selectedPlayer.player.version}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPlayer(null)}
                    className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl bg-slate-950/70 p-2.5">
                    <p className="text-slate-400">Sesiones</p>
                    <p className="text-base font-extrabold text-white">
                      {fmtNum(selectedPlayer.player.sessions)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 p-2.5">
                    <p className="text-slate-400">Eventos</p>
                    <p className="text-base font-extrabold text-cyan-300">
                      {fmtNum(selectedPlayer.player.events)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 p-2.5">
                    <p className="text-slate-400">FPS medio</p>
                    <p className="text-base font-extrabold text-emerald-300">
                      {selectedPlayer.player.avgFps ?? "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-950/70 p-2.5">
                    <p className="text-slate-400">Tiempo VR</p>
                    <p className="text-base font-extrabold text-amber-300">
                      {fmtDur(selectedPlayer.player.vrDurationSec)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Actividad reciente
                  </p>
                  <ul className="divide-y divide-white/8 text-xs max-h-60 overflow-y-auto">
                    {selectedPlayer.recentEvents.map((ev, idx) => (
                      <li key={`${ev.ts}-${idx}`} className="py-1.5 flex justify-between gap-3">
                        <span className="text-slate-200">{ev.phrase}</span>
                        <span className="text-slate-500 shrink-0">{fmtDateTime(ev.ts)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
