"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { HubLang } from "@/config/panels";
import type {
  HighlightRecord,
  ReplayMetadata,
  ReplayPayload,
} from "@/lib/replay-types";
import type {
  AvatarManifest,
  BroadcastCameraMode,
  BroadcastSessionSnapshot,
} from "@/lib/broadcast-types";
import { LiveBroadcastScene } from "@/scene/LiveBroadcastScene";
import { supportsWebGL } from "@/scene/PortalScene";
import { ReplayPlayer } from "@/components/ReplayPlayer";
import {
  Camera,
  ExternalLink,
  Film,
  Info,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Scissors,
  Shuffle,
} from "lucide-react";

interface LiveSectionProps {
  lang: HubLang;
}

interface LiveChannel {
  id: string;
  name?: string;
  viewers?: number;
}

interface BroadcastHudState {
  score: [number, number];
  games: [number, number];
  rally: number;
  lastSpeedKmh: number;
  lastEventText: string;
}

type LiveTab = "demo" | "replays" | "highlights";

const CAMERA_MODES: Array<{ id: BroadcastCameraMode; labelEs: string; labelEn: string }> = [
  { id: "lateral", labelEs: "Lateral", labelEn: "Side" },
  { id: "top", labelEs: "Superior", labelEn: "Top" },
  { id: "follow", labelEs: "Seguimiento", labelEn: "Follow" },
  { id: "replay", labelEs: "Rep. 0.5×", labelEn: "0.5× Replay" },
];

export function LiveSection({ lang }: LiveSectionProps) {
  const [tab, setTab] = useState<LiveTab>("demo");

  // Estado Escena 3D de Exhibición (2 Avatares completos aleatorios)
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LiveBroadcastScene | null>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [paused, setPaused] = useState(false);
  const [cam, setCam] = useState<BroadcastCameraMode>("lateral");
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [liveRooms, setLiveRooms] = useState<BroadcastSessionSnapshot[]>([]);
  const [playerA, setPlayerA] = useState<AvatarManifest | null>(null);
  const [playerB, setPlayerB] = useState<AvatarManifest | null>(null);
  const [hud, setHud] = useState<BroadcastHudState>({
    score: [0, 0],
    games: [0, 0],
    rally: 0,
    lastSpeedKmh: 0,
    lastEventText: "Exhibición 3D IA · Preparando saque",
  });

  // Estado Repeticiones 3D y Highlights
  const [replays, setReplays] = useState<ReplayMetadata[]>([]);
  const [selectedReplay, setSelectedReplay] = useState<ReplayPayload | null>(null);
  const [highlights, setHighlights] = useState<HighlightRecord[]>([]);

  // Montar LiveBroadcastScene (2 avatares reales aleatorios) solo cuando la pestaña `demo` está activa
  useEffect(() => {
    if (tab !== "demo") return;
    if (!supportsWebGL()) {
      setWebglOk(false);
      return;
    }
    const el = mountRef.current;
    if (!el) return;

    const liveScene = new LiveBroadcastScene(el, {
      onHudUpdate: (nextHud) => setHud(nextHud),
    });
    const { manifestA, manifestB } = liveScene.randomizeExhibitionMatch();
    setPlayerA(manifestA);
    setPlayerB(manifestB);
    setPaused(false);
    setCam("lateral");
    sceneRef.current = liveScene;

    return () => {
      liveScene.dispose();
      sceneRef.current = null;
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

  function handleRandomizeRivals() {
    const scene = sceneRef.current;
    if (!scene) return;
    const { manifestA, manifestB } = scene.randomizeExhibitionMatch();
    setPlayerA(manifestA);
    setPlayerB(manifestB);
    setPaused(false);
    scene.setPaused(false);
  }

  return (
    <div className="space-y-5">
      {/* Selector de modalidad: En Directo / Repeticiones 3D / Highlights */}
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
            {lang === "es" ? "En Directo / Exhibición 3D" : "Live / 3D Exhibition"}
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
            ? "Abrir Modo Evento / Pantalla Completa"
            : "Open Event / Fullscreen Mode"}
        </Link>
      </div>

      {/* PESTAÑA 1: SALAS VR REALES + EXHIBICIÓN 3D CON 2 AVATARES ALEATORIOS */}
      {tab === "demo" && (
        <div className="space-y-4">
          {/* Bloque prioritario: Salas VR reales emitiendo en directo */}
          {liveRooms.length > 0 ? (
            <div className="rounded-2xl border border-rose-400/45 bg-rose-500/12 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-200">
                  <Radio className="h-3.5 w-3.5 animate-pulse" />
                  {lang === "es"
                    ? `Partidas VR Reales en Directo (${liveRooms.length})`
                    : `Live Real VR Matches (${liveRooms.length})`}
                </p>
                <span className="text-[11px] text-rose-200/80">
                  Avatares, palas y marcador en tiempo real
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {liveRooms.slice(0, 4).map((room) => (
                  <Link
                    key={room.matchId}
                    href={`/live/broadcast?match=${encodeURIComponent(room.matchId)}`}
                    className="flex items-center justify-between rounded-xl border border-white/15 bg-slate-950/85 px-3.5 py-2.5 text-xs hover:border-cyan-400/70 transition"
                  >
                    <div>
                      <p className="font-bold text-white">{room.title}</p>
                      <p className="text-[11px] text-slate-300">
                        {room.manifests.A?.displayName ?? "Jugador A"} vs{" "}
                        {room.manifests.B?.displayName ?? "Jugador B"} ·{" "}
                        <span className="text-amber-300 font-bold">
                          {room.score[0]}–{room.score[1]}
                        </span>
                      </p>
                    </div>
                    <span className="rounded-lg bg-cyan-400/20 px-2.5 py-1 font-mono text-[11px] font-bold text-cyan-200">
                      Ver en 3D →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-2.5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-slate-500" />
                {lang === "es"
                  ? "No hay salas públicas VR emitiendo ahora mismo. Mientras tanto, disfruta de una partida simulada con avatares reales de CrazyPP."
                  : "No public VR rooms broadcasting right now. Enjoy a simulated 3D exhibition with real CrazyPP avatars meanwhile."}
              </span>
            </div>
          )}

          {/* Barra de estado y controles de la Exhibición 3D */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-300" />
              {lang === "es"
                ? "EXHIBICIÓN IA 3D · RIVALES ALEATORIOS (NO ES PARTIDA HUMANA)"
                : "3D AI EXHIBITION · RANDOM RIVALS (NOT A HUMAN MATCH)"}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleRandomizeRivals}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                title="Elegir dos nuevos avatares y palas al azar"
              >
                <Shuffle className="h-3.5 w-3.5" />
                {lang === "es" ? "Cambiar Rivales" : "Shuffle Rivals"}
              </button>

              {CAMERA_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setCam(m.id);
                    sceneRef.current?.setCameraMode(m.id);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                    cam === m.id
                      ? "border-amber-400 bg-amber-400 text-slate-950"
                      : "border-white/15 bg-slate-900/70 text-slate-200 hover:border-white/30"
                  }`}
                >
                  <Camera className="h-3 w-3" />
                  {lang === "es" ? m.labelEs : m.labelEn}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  const next = !paused;
                  setPaused(next);
                  sceneRef.current?.setPaused(next);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900/70 px-2.5 py-1 text-xs font-semibold text-white hover:border-white/30 cursor-pointer"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {paused ? "Reanudar" : "Pausar"}
              </button>

              <button
                type="button"
                onClick={() => sceneRef.current?.restart()}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900/70 px-2 py-1 text-xs text-white hover:border-white/30 cursor-pointer"
                title="Reiniciar marcador y saque"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Visor WebGL LiveBroadcastScene (2 Avatares completos con palas y saque real) */}
          <div className="relative h-[380px] sm:h-[440px] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950">
            {webglOk ? (
              <div ref={mountRef} className="h-full w-full" />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-300">
                WebGL no disponible en este navegador.
              </div>
            )}

            {/* Marcador deportivo */}
            <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 flex items-center overflow-hidden rounded-xl border border-white/15 bg-slate-950/85 backdrop-blur-md">
              <div className="px-3.5 py-2 text-center min-w-[110px]">
                <p className="text-[10px] font-extrabold text-cyan-300 truncate">
                  {playerA?.displayName ?? "Jugador A (IA)"}
                </p>
                <p className="text-[9px] text-slate-400 uppercase">
                  Pala {playerA?.paddle.skinId ?? "fuego"}
                </p>
                <p className="text-xl font-extrabold text-white leading-tight">{hud.score[0]}</p>
              </div>
              <div className="border-x border-white/10 bg-white/5 px-3 py-2 text-center">
                <p className="text-[10px] text-slate-400">RALLY</p>
                <p className="text-lg font-extrabold text-amber-300">{hud.rally}</p>
                <p className="text-[9px] text-slate-400">
                  Sets {hud.games[0]}–{hud.games[1]}
                </p>
              </div>
              <div className="px-3.5 py-2 text-center min-w-[110px]">
                <p className="text-[10px] font-extrabold text-amber-300 truncate">
                  {playerB?.displayName ?? "Jugador B (IA)"}
                </p>
                <p className="text-[9px] text-slate-400 uppercase">
                  Pala {playerB?.paddle.skinId ?? "carbon"}
                </p>
                <p className="text-xl font-extrabold text-white leading-tight">{hud.score[1]}</p>
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2">
              <span className="rounded-lg border border-emerald-400/30 bg-slate-950/80 px-3 py-1 text-xs font-extrabold text-emerald-300">
                {hud.lastSpeedKmh} km/h
              </span>
              <span className="rounded-lg border border-white/10 bg-slate-950/80 px-3 py-1 text-xs text-slate-200">
                {hud.lastEventText}
              </span>
            </div>
          </div>

          {/* Criterios reales de emisión y modos soportados */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/55 p-4 space-y-2.5 text-xs text-slate-300">
            <p className="inline-flex items-center gap-1.5 font-extrabold text-white uppercase tracking-wider text-[11px]">
              <Info className="h-3.5 w-3.5 text-cyan-300" />
              {lang === "es"
                ? "¿Qué partidas se emiten en Directo y qué ven los espectadores?"
                : "Which matches broadcast Live and what do spectators see?"}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/8 bg-slate-950/60 p-3">
                <p className="font-bold text-cyan-200 mb-1">1. Criterio de emisión</p>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Solo aparecen salas VR <strong>públicas/abiertas</strong> y partidos oficiales de
                  Torneo donde los jugadores autorizan emitir. Las salas privadas nunca se muestran.
                </p>
              </div>
              <div className="rounded-xl border border-white/8 bg-slate-950/60 p-3">
                <p className="font-bold text-amber-200 mb-1">2. Avatar y perfil real</p>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Se transmite el <code>AvatarManifest</code> de cada jugador (modelo 3D, pala,
                  colores, etiqueta de club e insignias) + poses reales de Quest en 3D sin vídeo.
                </p>
              </div>
              <div className="rounded-xl border border-white/8 bg-slate-950/60 p-3">
                <p className="font-bold text-emerald-200 mb-1">3. Modos compatibles</p>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Partidas <strong>1v1 Online</strong>, <strong>Torneos y Ligas</strong> y retos de
                  <strong> Clubes</strong>. Si no hay partidos activos, se muestra esta exhibición
                  IA con rivales aleatorios.
                </p>
              </div>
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
