"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { HubLang } from "@/config/panels";
import type {
  HighlightRecord,
  ReplayMetadata,
  ReplayPayload,
} from "@/lib/replay-types";
import type { BroadcastSessionSnapshot } from "@/lib/broadcast-types";
import { DemoArena, type DemoCameraMode, type DemoHudState } from "@/scene/DemoArena";
import { supportsWebGL } from "@/scene/PortalScene";
import { ReplayPlayer } from "@/components/ReplayPlayer";
import {
  Camera,
  ExternalLink,
  Film,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Scissors,
} from "lucide-react";

interface LiveSectionProps {
  lang: HubLang;
}

interface LiveChannel {
  id: string;
  name?: string;
  viewers?: number;
}

type LiveTab = "demo" | "replays" | "highlights";

export function LiveSection({ lang }: LiveSectionProps) {
  const [tab, setTab] = useState<LiveTab>("demo");

  // Estado Demo IA permanente
  const mountRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<DemoArena | null>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [paused, setPaused] = useState(false);
  const [cam, setCam] = useState<DemoCameraMode>("tv");
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [liveRooms, setLiveRooms] = useState<BroadcastSessionSnapshot[]>([]);
  const [hud, setHud] = useState<DemoHudState>({
    scoreMaquina: 0,
    scoreRival: 0,
    rally: 0,
    speedKmh: 0,
    server: "maquina",
    lastEvent: "DEMO IA · En curso",
  });

  // Estado Repeticiones 3D y Highlights
  const [replays, setReplays] = useState<ReplayMetadata[]>([]);
  const [selectedReplay, setSelectedReplay] = useState<ReplayPayload | null>(null);
  const [highlights, setHighlights] = useState<HighlightRecord[]>([]);

  // Montar DemoArena solo cuando la pestaña `demo` está activa (1 solo WebGL a la vez)
  useEffect(() => {
    if (tab !== "demo") return;
    if (!supportsWebGL()) {
      setWebglOk(false);
      return;
    }
    const el = mountRef.current;
    if (!el) return;

    const arena = new DemoArena(el, (nextHud) => setHud(nextHud));
    arenaRef.current = arena;
    return () => {
      arena.dispose();
      arenaRef.current = null;
    };
  }, [tab]);

  // Consultar salas LIVE 3D activas en el Hub
  useEffect(() => {
    if (tab !== "demo") return;
    let active = true;
    fetch("/api/live-broadcast/sessions")
      .then((r) => (r.ok ? r.json() : { sessions: [] }))
      .then((d: { sessions?: BroadcastSessionSnapshot[] }) => {
        if (active) setLiveRooms(d.sessions ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab]);

  // Consultar canales reales CRAZY TV si están configurados
  useEffect(() => {
    const liveUrl = process.env.NEXT_PUBLIC_LIVE_CHANNELS_URL;
    if (!liveUrl) return;
    let active = true;
    fetch(liveUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data.channels) ? (data.channels as LiveChannel[]) : [];
        setChannels(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Cargar índice de repeticiones y highlights
  useEffect(() => {
    if (tab === "replays") {
      fetch("/api/replays")
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((d: { items?: ReplayMetadata[] }) => {
          const list = d.items ?? [];
          setReplays(list);
          if (!selectedReplay && list.length > 0) {
            loadReplayById(list[0].slug);
          }
        })
        .catch(() => {});
    } else if (tab === "highlights") {
      fetch("/api/highlights")
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((d: { items?: HighlightRecord[] }) => setHighlights(d.items ?? []))
        .catch(() => {});
    }
  }, [tab, selectedReplay]);

  async function loadReplayById(idOrSlug: string) {
    const res = await fetch(`/api/replays/${encodeURIComponent(idOrSlug)}`);
    if (!res.ok) return;
    const data = (await res.json()) as { replay?: ReplayPayload };
    if (data.replay) setSelectedReplay(data.replay);
  }

  return (
    <div className="space-y-5">
      {/* Selector de modalidad: Demo IA / Repeticiones 3D / Highlights */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 rounded-xl bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setTab("demo")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
              tab === "demo"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            {lang === "es" ? "En Directo / Demo IA" : "Live / AI Demo"}
          </button>
          <button
            type="button"
            onClick={() => setTab("replays")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
              tab === "replays"
                ? "bg-cyan-400 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            {lang === "es" ? "Repeticiones 3D" : "3D Replays"}
          </button>
          <button
            type="button"
            onClick={() => setTab("highlights")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
              tab === "highlights"
                ? "bg-rose-400 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Scissors className="h-3.5 w-3.5" />
            Highlights
          </button>
        </div>
        <Link
          href="/live/broadcast"
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-extrabold text-cyan-200 hover:bg-cyan-500/25"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {lang === "es"
            ? "Retransmisión 3D (2 Avatares)"
            : "3D Broadcast (2 Avatars)"}
        </Link>
      </div>

      {/* PESTAÑA 1: DEMOSTRACIÓN PERMANENTE IA + CANALES REALES CRAZY TV */}
      {tab === "demo" && (
        <div className="space-y-4">
          {liveRooms.length > 0 && (
            <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3.5 space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-200">
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                {lang === "es"
                  ? `Salas 3D en Directo (${liveRooms.length})`
                  : `Live 3D Broadcast Rooms (${liveRooms.length})`}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {liveRooms.slice(0, 4).map((room) => (
                  <Link
                    key={room.matchId}
                    href={`/live/broadcast?match=${encodeURIComponent(room.matchId)}`}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-xs hover:border-cyan-400/60"
                  >
                    <div>
                      <p className="font-bold text-white">{room.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {room.manifests.A?.displayName ?? "Jugador A"} vs{" "}
                        {room.manifests.B?.displayName ?? "Jugador B"} ·{" "}
                        {room.score[0]}-{room.score[1]}
                      </p>
                    </div>
                    <span className="rounded-lg bg-cyan-400/15 px-2 py-1 font-mono text-[11px] font-bold text-cyan-200">
                      Ver 3D →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs font-extrabold tracking-wider text-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-300" />
              {lang === "es"
                ? "DEMOSTRACIÓN PERMANENTE IA · NO ES PARTIDA REAL DE USUARIOS"
                : "PERMANENT AI DEMONSTRATION · NOT A LIVE HUMAN MATCH"}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["tv", "top", "court"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setCam(mode);
                    arenaRef.current?.setCameraMode(mode);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold uppercase cursor-pointer ${
                    cam === mode
                      ? "border-amber-400 bg-amber-400 text-slate-950"
                      : "border-white/15 bg-slate-900/70 text-slate-200"
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  {mode === "tv" ? "TV" : mode === "top" ? "Cenital" : "Pista"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const next = !paused;
                  setPaused(next);
                  arenaRef.current?.setPaused(next);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {paused ? "Reanudar" : "Pausar"}
              </button>
              <button
                type="button"
                onClick={() => arenaRef.current?.restart()}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900/70 px-2.5 py-1 text-xs text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="relative h-[360px] sm:h-[410px] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950">
            {webglOk ? (
              <div ref={mountRef} className="h-full w-full" />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-300">
                WebGL no disponible en este navegador.
              </div>
            )}

            <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 flex items-center overflow-hidden rounded-xl border border-white/15 bg-slate-950/85 backdrop-blur-md">
              <div className="px-4 py-2 text-center">
                <p className="text-[10px] font-bold text-cyan-300">MÁQUINA (IA)</p>
                <p className="text-2xl font-extrabold text-white">{hud.scoreMaquina}</p>
              </div>
              <div className="border-x border-white/10 bg-white/5 px-3 py-2 text-center">
                <p className="text-[10px] text-slate-400">RALLY</p>
                <p className="text-lg font-extrabold text-amber-300">{hud.rally}</p>
              </div>
              <div className="px-4 py-2 text-center">
                <p className="text-[10px] font-bold text-rose-300">RIVAL (IA)</p>
                <p className="text-2xl font-extrabold text-white">{hud.scoreRival}</p>
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-3 left-3 flex gap-2">
              <span className="rounded-lg border border-emerald-400/30 bg-slate-950/80 px-3 py-1 text-xs font-extrabold text-emerald-300">
                {hud.speedKmh} km/h
              </span>
              <span className="rounded-lg border border-white/10 bg-slate-950/80 px-3 py-1 text-xs text-slate-200">
                {hud.lastEvent}
              </span>
            </div>
          </div>

          {channels.length > 0 && (
            <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-rose-200">
                <Radio className="h-4 w-4 animate-pulse" />
                Emisiones reales activas en CRAZY TV
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {channels.map((c) => (
                  <a
                    key={c.id}
                    href={`/play/tv.html#${encodeURIComponent(c.id)}`}
                    className="flex items-center justify-between rounded-xl border border-white/15 bg-slate-950/70 px-4 py-2.5 text-sm text-white hover:border-amber-400"
                  >
                    <span className="font-bold">{c.name || c.id}</span>
                    <span className="text-xs text-amber-300">{c.viewers ?? 0} espectadores</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 2: REPETICIONES 3D FIELES */}
      {tab === "replays" && (
        <div className="space-y-4">
          {selectedReplay ? (
            <ReplayPlayer
              replay={selectedReplay}
              sharePath={`/replays/${selectedReplay.metadata.slug}`}
              allowCreateHighlight
              onHighlightCreated={(hl) => setHighlights((prev) => [hl, ...prev])}
            />
          ) : (
            <p className="py-6 text-center text-sm text-slate-400">Cargando repetición 3D…</p>
          )}

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Biblioteca de repeticiones ({replays.length})
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {replays.map((r) => (
                <div
                  key={r.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                    selectedReplay?.metadata.id === r.id
                      ? "border-cyan-400 bg-cyan-500/10"
                      : "border-white/10 bg-slate-900/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => loadReplayById(r.slug)}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <p className="font-bold text-white">{r.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {r.playerA} {r.finalScore[0]}–{r.finalScore[1]} {r.playerB} ·{" "}
                      {(r.durationMs / 1000).toFixed(1)}s · {r.origin}
                    </p>
                  </button>
                  <Link
                    href={`/replays/${r.slug}`}
                    className="rounded-lg border border-white/15 bg-slate-950 p-1.5 text-cyan-300 hover:border-cyan-400"
                    title="Abrir página compartible"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: HIGHLIGHTS COMPARTIBLES */}
      {tab === "highlights" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-300">
            Cada highlight tiene una URL estable compartible para que cualquier amigo vea la
            jugada en 3D sin instalar nada.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {highlights.map((hl) => (
              <Link
                key={hl.id}
                href={`/highlights/${hl.slug}`}
                className="flex flex-col justify-between rounded-2xl border border-white/12 bg-slate-900/70 p-4 hover:border-rose-400 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase">
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-200">
                      {hl.category}
                    </span>
                    <span className="text-amber-300">
                      {hl.origin === "ai_demo" ? "DEMO IA" : hl.origin}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-white pt-1">{hl.title}</p>
                  <p className="text-xs text-slate-400">
                    {hl.playerA} vs {hl.playerB} ·{" "}
                    {((hl.endMs - hl.startMs) / 1000).toFixed(1)}s · por @{hl.createdByHandle}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-cyan-300">
                  Ver jugada en 3D <ExternalLink className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
