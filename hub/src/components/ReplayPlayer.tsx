"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  HighlightCategory,
  HighlightRecord,
  ReplayOrigin,
  ReplayPayload,
} from "@/lib/replay-types";
import {
  ReplayViewer3D,
  type ReplayCameraMode,
  type ReplayTickHud,
} from "@/scene/ReplayViewer3D";
import { supportsWebGL } from "@/scene/PortalScene";
import {
  Camera,
  Check,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Share2,
} from "lucide-react";

interface ReplayPlayerProps {
  replay: ReplayPayload;
  clipRange?: { startMs: number; endMs: number };
  sharePath: string;
  allowCreateHighlight?: boolean;
  onHighlightCreated?: (hl: HighlightRecord) => void;
}

function originBadge(origin: ReplayOrigin): { label: string; cls: string } {
  if (origin === "authoritative_server") {
    return {
      label: "PARTIDA VERIFICADA · SERVIDOR",
      cls: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (origin === "vr_match") {
    return {
      label: "PARTIDA REAL · CRAZYPP VR",
      cls: "border-cyan-400/40 bg-cyan-500/15 text-cyan-200",
    };
  }
  return {
    label: "DEMO IA · NO ES PARTIDA REAL",
    cls: "border-amber-400/40 bg-amber-400/15 text-amber-200",
  };
}

function fmtSec(ms: number): string {
  const s = Math.max(0, ms / 1000);
  return `${s.toFixed(1)}s`;
}

export function ReplayPlayer({
  replay,
  clipRange,
  sharePath,
  allowCreateHighlight = false,
  onHighlightCreated,
}: ReplayPlayerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<ReplayViewer3D | null>(null);

  const [webglOk, setWebglOk] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [cam, setCam] = useState<ReplayCameraMode>("tv");
  const [copied, setCopied] = useState(false);

  const [showClipForm, setShowClipForm] = useState(false);
  const [hlTitle, setHlTitle] = useState("");
  const [hlCat, setHlCat] = useState<HighlightCategory>("rally");
  const [hlStartSec, setHlStartSec] = useState("2");
  const [hlEndSec, setHlEndSec] = useState(
    String(Math.min(8, Math.max(3, Math.floor(replay.metadata.durationMs / 1000))))
  );
  const [hlMsg, setHlMsg] = useState<string | null>(null);

  const [hud, setHud] = useState<ReplayTickHud>({
    tMs: clipRange?.startMs ?? 0,
    ball: [0, 0.9, 0],
    paddleA: [0, 0.9, 1.5],
    paddleB: [0, 0.9, -1.5],
    score: [0, 0],
    rally: 0,
    speedKmh: 0,
    recentBounce: null,
    lastEventLabel: "",
    playing: true,
    speed: 1,
    clipStartMs: clipRange?.startMs ?? 0,
    clipEndMs: clipRange?.endMs ?? replay.metadata.durationMs,
  });

  useEffect(() => {
    if (!supportsWebGL()) {
      setWebglOk(false);
      return;
    }
    const el = mountRef.current;
    if (!el) return;

    const viewer = new ReplayViewer3D(el, replay, (next) => setHud(next), clipRange);
    viewerRef.current = viewer;
    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, [replay, clipRange]);

  function togglePlay() {
    const next = !playing;
    setPlaying(next);
    viewerRef.current?.setPlaying(next);
  }

  function handleSpeed(val: number) {
    setSpeed(val);
    viewerRef.current?.setSpeed(val);
  }

  function handleCam(mode: ReplayCameraMode) {
    setCam(mode);
    viewerRef.current?.setCameraMode(mode);
  }

  function handleShare() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : `https://crazypp.kendra.es${sharePath}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCreateHighlight(e: FormEvent) {
    e.preventDefault();
    setHlMsg(null);
    const startMs = Math.round(Number(hlStartSec) * 1000);
    const endMs = Math.round(Number(hlEndSec) * 1000);
    const res = await fetch("/api/highlights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        replayId: replay.metadata.id,
        title: hlTitle,
        category: hlCat,
        startMs,
        endMs,
      }),
    });
    const data = (await res.json()) as { highlight?: HighlightRecord; error?: string };
    if (!res.ok || !data.highlight) {
      setHlMsg(data.error || "Inicia sesión para guardar highlights compartibles.");
      return;
    }
    setHlMsg(`Highlight publicado: /highlights/${data.highlight.slug}`);
    setHlTitle("");
    onHighlightCreated?.(data.highlight);
  }

  const badge = originBadge(replay.metadata.origin);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider ${badge.cls}`}
          >
            {badge.label}
          </span>
          <h3 className="text-base sm:text-lg font-extrabold text-white">
            {replay.metadata.title}
          </h3>
          <p className="text-[11px] text-slate-400">
            {replay.metadata.playerA} vs {replay.metadata.playerB} · Motor{" "}
            {replay.metadata.engineVersion} ({replay.metadata.physicsVersion}) ·{" "}
            {(replay.metadata.sizeBytes / 1024).toFixed(1)} KB gzip
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white hover:border-amber-400 cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            {copied ? "Enlace copiado" : "Compartir"}
          </button>

          {allowCreateHighlight && (
            <button
              type="button"
              onClick={() => setShowClipForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
            >
              <Scissors className="h-3.5 w-3.5" />
              Crear Highlight
            </button>
          )}
        </div>
      </div>

      {/* Visor 3D fiel */}
      <div className="relative h-[340px] sm:h-[400px] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950">
        {webglOk ? (
          <div ref={mountRef} className="h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            WebGL no disponible para el reproductor 3D.
          </div>
        )}

        {/* Marcador sincronizado */}
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 flex items-center overflow-hidden rounded-xl border border-white/15 bg-slate-950/85 backdrop-blur-md">
          <div className="px-3.5 py-1.5 text-center">
            <p className="text-[10px] font-bold text-rose-300 truncate max-w-[90px]">
              {replay.metadata.playerA}
            </p>
            <p className="text-xl font-extrabold text-white">{hud.score[0]}</p>
          </div>
          <div className="border-x border-white/10 bg-white/5 px-3 py-1.5 text-center">
            <p className="text-[9px] uppercase text-slate-400">RALLY</p>
            <p className="text-base font-extrabold text-amber-300">{hud.rally}</p>
          </div>
          <div className="px-3.5 py-1.5 text-center">
            <p className="text-[10px] font-bold text-cyan-300 truncate max-w-[90px]">
              {replay.metadata.playerB}
            </p>
            <p className="text-xl font-extrabold text-white">{hud.score[1]}</p>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 flex gap-2">
          {hud.speedKmh > 0 && (
            <span className="rounded-lg border border-emerald-400/30 bg-slate-950/85 px-2.5 py-1 text-xs font-extrabold text-emerald-300">
              {hud.speedKmh} km/h
            </span>
          )}
          {hud.lastEventLabel && (
            <span className="rounded-lg border border-white/10 bg-slate-950/85 px-2.5 py-1 text-xs text-slate-200">
              {hud.lastEventLabel}
            </span>
          )}
        </div>
      </div>

      {/* Controles de reproducción, scrub, velocidad y cámaras */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-3 space-y-2.5">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono text-slate-300 w-10">
            {fmtSec(hud.tMs)}
          </span>
          <input
            type="range"
            aria-label="Línea de tiempo de la repetición"
            min={hud.clipStartMs}
            max={Math.max(hud.clipStartMs + 1, hud.clipEndMs)}
            value={Math.round(hud.tMs)}
            onChange={(e) => viewerRef.current?.seek(Number(e.target.value))}
            className="flex-1 accent-amber-400 cursor-pointer"
          />
          <span className="text-[11px] font-mono text-slate-400 w-10 text-right">
            {fmtSec(hud.clipEndMs)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? "Pausar" : "Reproducir"}
            </button>
            <button
              type="button"
              onClick={() => viewerRef.current?.seek(hud.clipStartMs)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className="ml-2 flex items-center gap-1">
              {[0.25, 0.5, 1, 1.5].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => handleSpeed(sp)}
                  className={`rounded px-2 py-1 text-[11px] font-bold cursor-pointer ${
                    speed === sp
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-slate-950 text-slate-300 hover:text-white"
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(["tv", "top", "court"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleCam(mode)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer ${
                  cam === mode
                    ? "border-amber-400 bg-amber-400 text-slate-950"
                    : "border-white/15 bg-slate-950 text-slate-300"
                }`}
              >
                <Camera className="h-3 w-3" />
                {mode === "tv" ? "TV" : mode === "top" ? "Cenital" : "Pista"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Formulario crear Highlight compartible */}
      {showClipForm && (
        <form
          onSubmit={handleCreateHighlight}
          className="rounded-2xl border border-cyan-400/30 bg-slate-900/85 p-4 space-y-3 text-xs"
        >
          <p className="font-bold text-cyan-200">
            Recortar y publicar Highlight compartible (/highlights/…)
          </p>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input
              type="text"
              required
              minLength={3}
              maxLength={80}
              value={hlTitle}
              onChange={(e) => setHlTitle(e.target.value)}
              placeholder="Ej. Remate cruzado decisivo"
              className="sm:col-span-2 rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-white"
            />
            <select
              value={hlCat}
              onChange={(e) => setHlCat(e.target.value as HighlightCategory)}
              className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-white"
            >
              <option value="rally">Rally largo</option>
              <option value="smash">Remate</option>
              <option value="match_point">Punto decisivo</option>
              <option value="serve">Saque</option>
              <option value="skill">Jugada de habilidad</option>
            </select>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                step="0.5"
                min="0"
                value={hlStartSec}
                onChange={(e) => setHlStartSec(e.target.value)}
                className="w-16 rounded-lg border border-white/15 bg-slate-950 px-2 py-2 text-white"
                title="Inicio (segundos)"
              />
              <span className="text-slate-400">–</span>
              <input
                type="number"
                step="0.5"
                min="1"
                value={hlEndSec}
                onChange={(e) => setHlEndSec(e.target.value)}
                className="w-16 rounded-lg border border-white/15 bg-slate-950 px-2 py-2 text-white"
                title="Fin (segundos)"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            {hlMsg ? <span className="text-emerald-300">{hlMsg}</span> : <span />}
            <button
              type="submit"
              className="rounded-xl bg-cyan-400 px-4 py-2 font-extrabold text-slate-950 hover:bg-cyan-300 cursor-pointer"
            >
              Publicar Highlight
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
