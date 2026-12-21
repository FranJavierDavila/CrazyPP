"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LiveBroadcastScene } from "@/scene/LiveBroadcastScene";
import { supportsWebGL } from "@/scene/PortalScene";
import {
  AVATAR_CATALOG_HUB,
  PADDLE_SKIN_STYLES,
  createDefaultManifest,
  type AvatarCatalogId,
  type AvatarManifest,
  type BroadcastCameraMode,
  type BroadcastDisplayProfile,
  type BroadcastFrameMessage,
  type BroadcastPlayerSlot,
  type BroadcastSessionSnapshot,
  type QuestBenchmarkReport,
} from "@/lib/broadcast-types";
import {
  Activity,
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Film,
  Monitor,
  Radio,
  Smartphone,
  Tv,
  Users,
} from "lucide-react";

type AvatarKey = AvatarCatalogId;

export default function LiveBroadcastPage() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LiveBroadcastScene | null>(null);

  const [webglOk, setWebglOk] = useState(true);
  const [sourceMode, setSourceMode] = useState<"sim" | "live">("sim");
  const [cameraMode, setCameraMode] = useState<BroadcastCameraMode>("lateral");
  const [profile, setProfile] = useState<BroadcastDisplayProfile>("desktop");

  const [avatarA, setAvatarA] = useState<AvatarKey>("basico");
  const [paddleA, setPaddleA] = useState("fuego");
  const [avatarB, setAvatarB] = useState<AvatarKey>("female");
  const [paddleB, setPaddleB] = useState("carbon");

  const [hud, setHud] = useState({
    score: [0, 0] as [number, number],
    games: [0, 0] as [number, number],
    rally: 0,
    lastSpeedKmh: 0,
    lastEventText: "Simulador 2 Avatares · 30 Hz",
  });

  // Sala real 2 visores Quest (SSE)
  const [matchId, setMatchId] = useState("quest-test-1");
  const [liveStatus, setLiveStatus] = useState<"disconnected" | "connecting" | "connected">(
    "disconnected"
  );
  const [viewerCount, setViewerCount] = useState(1);
  const [manifestA, setManifestA] = useState<AvatarManifest>(() =>
    createDefaultManifest("A", "basico", "fuego")
  );
  const [manifestB, setManifestB] = useState<AvatarManifest>(() =>
    createDefaultManifest("B", "female", "carbon")
  );
  const [benchmarks, setBenchmarks] = useState<QuestBenchmarkReport[]>([]);
  const [copiedSlot, setCopiedSlot] = useState<"A" | "B" | null>(null);
  const [savingReplay, setSavingReplay] = useState(false);
  const [savedReplayUrl, setSavedReplayUrl] = useState<string | null>(null);
  const [runningBench, setRunningBench] = useState(false);

  // Leer ?match=<id> de la URL para entrar directamente a una sala LIVE
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const m = params.get("match");
    if (m && m.trim()) {
      setMatchId(m.trim());
      setSourceMode("live");
    }
  }, []);

  // Montar escena 3D independiente
  useEffect(() => {
    if (!supportsWebGL()) {
      setWebglOk(false);
      return;
    }
    const el = hostRef.current;
    if (!el) return;

    const scene = new LiveBroadcastScene(el, {
      onHudUpdate: (next) => setHud(next),
    });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sincronizar cámara, perfil y modo simulador
  useEffect(() => {
    sceneRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    sceneRef.current?.setProfile(profile);
  }, [profile]);

  useEffect(() => {
    sceneRef.current?.setSimulationActive(sourceMode === "sim");
  }, [sourceMode]);

  // Hot-swap de AvatarManifest en modo simulador (prueba caché GLB sin reenviar mallas)
  useEffect(() => {
    if (sourceMode !== "sim") return;
    const mA = createDefaultManifest("A", avatarA, paddleA);
    setManifestA(mA);
    void sceneRef.current?.applyManifest("A", mA);
  }, [sourceMode, avatarA, paddleA]);

  useEffect(() => {
    if (sourceMode !== "sim") return;
    const mB = createDefaultManifest("B", avatarB, paddleB);
    setManifestB(mB);
    void sceneRef.current?.applyManifest("B", mB);
  }, [sourceMode, avatarB, paddleB]);

  // Conexión SSE real a una sala LIVE de 2 visores Quest (con reconexión automática nativa de EventSource)
  useEffect(() => {
    if (sourceMode !== "live") {
      setLiveStatus("disconnected");
      return;
    }
    setLiveStatus("connecting");
    const es = new EventSource(
      `/api/live-broadcast/sessions/${encodeURIComponent(matchId)}/stream`
    );

    es.addEventListener("init", (ev) => {
      try {
        const snap = JSON.parse((ev as MessageEvent).data) as BroadcastSessionSnapshot;
        setLiveStatus("connected");
        setViewerCount(Math.max(1, snap.viewerCount));
        if (snap.manifests.A) {
          setManifestA(snap.manifests.A);
          void sceneRef.current?.applyManifest("A", snap.manifests.A);
        }
        if (snap.manifests.B) {
          setManifestB(snap.manifests.B);
          void sceneRef.current?.applyManifest("B", snap.manifests.B);
        }
        if (snap.latestPoses.A) sceneRef.current?.ingestPose(snap.latestPoses.A);
        if (snap.latestPoses.B) sceneRef.current?.ingestPose(snap.latestPoses.B);
        if (snap.ball) sceneRef.current?.ingestBall(snap.ball);
        sceneRef.current?.ingestScoreAndEvents(snap.score, snap.games, snap.rally, snap.recentEvents);
        setBenchmarks(snap.benchmarks ?? []);
      } catch {}
    });

    es.addEventListener("manifest", (ev) => {
      try {
        const msg = JSON.parse((ev as MessageEvent).data) as {
          slot: BroadcastPlayerSlot;
          manifest: AvatarManifest;
        };
        if (msg.slot === "A") setManifestA(msg.manifest);
        else setManifestB(msg.manifest);
        void sceneRef.current?.applyManifest(msg.slot, msg.manifest);
      } catch {}
    });

    es.addEventListener("frame", (ev) => {
      try {
        const frame = JSON.parse((ev as MessageEvent).data) as BroadcastFrameMessage;
        for (const p of frame.poses) sceneRef.current?.ingestPose(p);
        if (frame.ball) sceneRef.current?.ingestBall(frame.ball);
        sceneRef.current?.ingestScoreAndEvents(
          frame.score,
          frame.games,
          frame.rally,
          frame.events
        );
      } catch {}
    });

    es.addEventListener("benchmark", (ev) => {
      try {
        const rep = JSON.parse((ev as MessageEvent).data) as QuestBenchmarkReport;
        setBenchmarks((prev) => [rep, ...prev].slice(0, 12));
      } catch {}
    });

    es.onerror = () => {
      setLiveStatus("connecting");
    };

    return () => {
      es.close();
    };
  }, [sourceMode, matchId]);

  function copyQuestSnippet(slot: "A" | "B") {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://crazypp.kendra.es";
    const snippet = `(function(){var s=document.createElement('script');s.src='${origin}/sdk/live-pose-adapter.js';s.onload=function(){window.CrazyPPLiveAdapter.attach({hubUrl:'${origin}',matchId:'${matchId}',slot:'${slot}',mode:'pose_and_sport',targetHz:30});};document.head.appendChild(s);})();`;
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopiedSlot(slot);
    setTimeout(() => setCopiedSlot(null), 2000);
  }

  async function handleSaveReplay() {
    setSavingReplay(true);
    setSavedReplayUrl(null);
    try {
      const exported = sceneRef.current?.exportRecentReplayFrames();
      const body =
        sourceMode === "sim" && exported && exported.frames.length >= 2
          ? {
              title: `Broadcast 3D · ${manifestA.displayName} vs ${manifestB.displayName}`,
              origin: "ai_demo",
              playerA: manifestA.displayName,
              playerB: manifestB.displayName,
              finalScore: exported.finalScore,
              frames: exported.frames,
              events: [],
            }
          : {
              title: `LIVE 3D · ${manifestA.displayName} vs ${manifestB.displayName}`,
            };

      const res = await fetch(
        `/api/live-broadcast/sessions/${encodeURIComponent(matchId)}/save-replay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const data = (await res.json()) as { shareUrl?: string };
      if (res.ok && data.shareUrl) {
        setSavedReplayUrl(data.shareUrl);
      }
    } catch {
      // Silencioso
    } finally {
      setSavingReplay(false);
    }
  }

  async function handleLocalBenchmark() {
    setRunningBench(true);
    try {
      const samplesUs: number[] = [];
      let bytesTotal = 0;
      const samplePayload = {
        poses: [
          {
            slot: "A",
            seq: 1,
            gameTimeMs: 1000,
            flags: 7,
            head: [0.1, 1.65, 1.82, 0, 1, 0, 0],
            leftHand: [-0.25, 1.04, 1.54, 0, 0, 0, 1],
            rightHand: [0.28, 1.02, 1.46, 0, 0, 0, 1],
            paddle: [0.28, 1.02, 1.46, 0, 0, 0, 1],
            animState: "forehand",
          },
        ],
        ball: { seq: 1, gameTimeMs: 1000, p: [0, 0.95, 0.3], v: [0, 0.5, -4], state: "rally" },
        score: hud.score,
        rally: hud.rally,
      };
      for (let i = 0; i < 60; i += 1) {
        const t0 = performance.now();
        const json = JSON.stringify(samplePayload);
        samplesUs.push((performance.now() - t0) * 1000);
        bytesTotal += json.length;
      }
      samplesUs.sort((a, b) => a - b);
      const avgUs = Math.round(samplesUs.reduce((a, b) => a + b, 0) / samplesUs.length);
      const p95Us = Math.round(samplesUs[Math.floor(samplesUs.length * 0.95)]);
      const kbps = Math.round(((bytesTotal * 8) / 1000 / 2) * 10) / 10;

      const res = await fetch(
        `/api/live-broadcast/sessions/${encodeURIComponent(matchId)}/benchmark`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slot: "A",
            mode: "pose_and_sport",
            durationSec: 2,
            fpsAvg: 60,
            fpsMin: 58,
            xrCpuWorkMsAvg: 1.8,
            serializeUsAvg: avgUs,
            serializeUsP95: p95Us,
            heapUsedMb: 0,
            bandwidthKbps: kbps,
            sentFrames: 60,
            droppedFrames: 0,
          }),
        }
      );
      const data = (await res.json()) as { report?: QuestBenchmarkReport };
      if (res.ok && data.report) {
        setBenchmarks((prev) => [data.report!, ...prev].slice(0, 12));
      }
    } finally {
      setRunningBench(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#050b1a] text-white flex flex-col">
      {/* Barra superior compacta (se minimiza en modo Pantalla de Evento) */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-950/85 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:border-cyan-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Hub
          </Link>
          <div>
            <p className="text-sm font-extrabold tracking-wide">
              CRAZY<span className="text-amber-400">PP</span>{" "}
              <span className="text-cyan-300">LIVE 3D BROADCAST</span>
            </p>
            <p className="text-[11px] text-slate-400">
              Retransmisión con 2 avatares 3D completos · IK híbrida + Tracking Quest
            </p>
          </div>
        </div>

        {/* Selector Modo Simulador vs Sala Real 2 Visores */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSourceMode("sim")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
              sourceMode === "sim"
                ? "bg-amber-400 text-slate-950"
                : "border border-white/15 bg-slate-900 text-slate-300"
            }`}
          >
            Simulador 2 Avatares
          </button>
          <button
            type="button"
            onClick={() => setSourceMode("live")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
              sourceMode === "live"
                ? "bg-rose-500 text-white"
                : "border border-white/15 bg-slate-900 text-slate-300"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Sala Real 2 Quest (LIVE)
          </button>
          <button
            type="button"
            disabled={savingReplay}
            onClick={handleSaveReplay}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-60"
          >
            <Film className="h-3.5 w-3.5" />
            {savingReplay ? "Guardando…" : "Guardar Repetición 3D"}
          </button>
          {savedReplayUrl && (
            <Link
              href={savedReplayUrl}
              className="rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-slate-950"
            >
              Ver Repetición →
            </Link>
          )}
        </div>
      </header>

      {/* Escena 3D principal + HUD TV superpuesto */}
      <section className="relative flex-1 min-h-[520px] w-full">
        {webglOk ? (
          <div ref={hostRef} className="absolute inset-0 h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center p-8 text-sm text-slate-400">
            WebGL no disponible en este navegador.
          </div>
        )}

        {/* Marcador estilo Broadcast TV */}
        <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 flex items-center gap-3 rounded-2xl border border-cyan-400/35 bg-slate-950/85 px-4 py-2.5 backdrop-blur-md shadow-2xl">
          <div className="text-right min-w-[110px]">
            <p className="text-xs font-extrabold text-cyan-300 truncate">
              {manifestA.clubTag ? `[${manifestA.clubTag}] ` : ""}
              {manifestA.displayName}
            </p>
            <p className="text-[10px] font-mono text-slate-400">
              {manifestA.avatarId} · {manifestA.paddle.skinId}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-1 font-mono">
            <span className="text-lg sm:text-2xl font-black text-white">{hud.score[0]}</span>
            <span className="text-xs text-slate-400">-</span>
            <span className="text-lg sm:text-2xl font-black text-amber-300">{hud.score[1]}</span>
          </div>
          <div className="text-left min-w-[110px]">
            <p className="text-xs font-extrabold text-amber-300 truncate">
              {manifestB.clubTag ? `[${manifestB.clubTag}] ` : ""}
              {manifestB.displayName}
            </p>
            <p className="text-[10px] font-mono text-slate-400">
              {manifestB.avatarId} · {manifestB.paddle.skinId}
            </p>
          </div>
        </div>

        {/* Telemetría deportiva discreta inferior */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-1.5 text-[11px] font-mono text-slate-200 backdrop-blur-md">
          <span className="text-cyan-300">RALLY {hud.rally}</span>
          <span>·</span>
          <span className="text-amber-300">{hud.lastSpeedKmh} km/h</span>
          <span>·</span>
          <span>{hud.lastEventText}</span>
          {sourceMode === "live" && (
            <>
              <span>·</span>
              <span
                className={
                  liveStatus === "connected" ? "text-emerald-300" : "text-amber-300"
                }
              >
                SSE {liveStatus} ({viewerCount} esp.)
              </span>
            </>
          )}
        </div>

        {/* Selector flotante de Cámaras y Perfiles */}
        <div className="absolute bottom-4 right-4 z-10 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/85 p-1 backdrop-blur-md text-[11px]">
            <Camera className="h-3.5 w-3.5 mx-1.5 text-cyan-300" />
            {(
              [
                ["lateral", "Lateral"],
                ["top", "Superior"],
                ["follow", "Seguimiento"],
                ["replay", "Repetición 0.5×"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCameraMode(id)}
                className={`rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                  cameraMode === id
                    ? "bg-cyan-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/85 p-1 backdrop-blur-md text-[11px]">
            {(
              [
                ["desktop", Monitor, "PC"],
                ["mobile", Smartphone, "Móvil"],
                ["event", Tv, "Evento"],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setProfile(id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold cursor-pointer ${
                  profile === id
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Panel inferior de control (oculto en perfil Pantalla de Evento) */}
      {profile !== "event" && (
        <section className="border-t border-white/10 bg-slate-950/90 px-4 py-4 sm:px-6">
          <div className="mx-auto max-w-6xl grid gap-4 md:grid-cols-2">
            {sourceMode === "sim" ? (
              <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-3 text-xs">
                <p className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                  <Users className="h-4 w-4" />
                  Prueba de Avatar Manifest en caliente (caché GLB sin retransmitir mallas)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-slate-400 font-semibold">Jugador A (+Z)</p>
                    <select
                      value={avatarA}
                      onChange={(e) => setAvatarA(e.target.value as AvatarKey)}
                      className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-white"
                    >
                      {Object.values(AVATAR_CATALOG_HUB).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={paddleA}
                      onChange={(e) => setPaddleA(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-white"
                    >
                      {Object.entries(PADDLE_SKIN_STYLES).map(([k, v]) => (
                        <option key={k} value={k}>
                          Pala: {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-slate-400 font-semibold">Jugador B (-Z)</p>
                    <select
                      value={avatarB}
                      onChange={(e) => setAvatarB(e.target.value as AvatarKey)}
                      className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-white"
                    >
                      {Object.values(AVATAR_CATALOG_HUB).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={paddleB}
                      onChange={(e) => setPaddleB(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-white"
                    >
                      {Object.entries(PADDLE_SKIN_STYLES).map(([k, v]) => (
                        <option key={k} value={k}>
                          Pala: {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-rose-400/30 bg-slate-900/70 p-4 space-y-3 text-xs">
                <p className="inline-flex items-center gap-1.5 font-bold text-rose-300">
                  <Radio className="h-4 w-4" />
                  Conectar 2 Visores Meta Quest reales (LivePoseAdapter sin tocar PAL1)
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">ID Sala:</span>
                  <input
                    value={matchId}
                    onChange={(e) => setMatchId(e.target.value)}
                    className="flex-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyQuestSnippet("A")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 font-extrabold text-slate-950 cursor-pointer"
                  >
                    {copiedSlot === "A" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    Copiar snippet Visor A
                  </button>
                  <button
                    type="button"
                    onClick={() => copyQuestSnippet("B")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 font-extrabold text-slate-950 cursor-pointer"
                  >
                    {copiedSlot === "B" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    Copiar snippet Visor B
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Ejecuta el snippet en la consola remota del navegador de cada Quest para publicar su AvatarManifest y PoseStream a 30 Hz.
                </p>
              </div>
            )}

            {/* Panel de Benchmark A/B/C de Quest */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
                  <Activity className="h-4 w-4" />
                  Medición de Rendimiento (off vs pose_only vs pose_and_sport)
                </p>
                <button
                  type="button"
                  disabled={runningBench}
                  onClick={handleLocalBenchmark}
                  className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer disabled:opacity-60"
                >
                  {runningBench ? "Midiendo…" : "Benchmark Serialización"}
                </button>
              </div>
              {benchmarks.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  Sin informes recibidos aún. En el visor Quest, ejecuta{" "}
                  <code className="text-amber-300">
                    CrazyPPLiveAdapter.runBenchmark(&apos;pose_and_sport&apos;, 15)
                  </code>{" "}
                  para comparar FPS, tiempo CPU XR, serialización (µs) y ancho de banda (kbps).
                </p>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {benchmarks.map((b, i) => (
                    <div
                      key={`${b.recordedAt}-${i}`}
                      className="flex flex-wrap justify-between rounded-lg bg-slate-950/70 px-3 py-1.5 font-mono text-[11px]"
                    >
                      <span className="text-amber-300">
                        [{b.slot}] {b.mode}
                      </span>
                      <span>
                        {b.fpsAvg} fps (min {b.fpsMin}) · CPU {b.xrCpuWorkMsAvg}ms · Ser{" "}
                        {b.serializeUsAvg}µs · {b.bandwidthKbps} kbps
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
