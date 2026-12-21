"use client";

import { useEffect, useRef, useState } from "react";
import type { HubLang } from "@/config/panels";
import {
  MaquinaChallenge,
  type ChallengeHudState,
} from "@/minigames/MaquinaChallenge";
import { supportsWebGL } from "@/scene/PortalScene";
import { Heart, Play, Share2, Trophy, Flame, Check } from "lucide-react";

interface PlayWebSectionProps {
  lang: HubLang;
}

export function PlayWebSection({ lang }: PlayWebSectionProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<MaquinaChallenge | null>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [copied, setCopied] = useState(false);
  const [hud, setHud] = useState<ChallengeHudState>({
    status: "ready",
    score: 0,
    bestScore: 0,
    streak: 0,
    bestStreak: 0,
    lives: 3,
    wave: 1,
    feedback: "",
  });

  useEffect(() => {
    if (!supportsWebGL()) {
      setWebglOk(false);
      return;
    }
    const el = mountRef.current;
    if (!el) return;

    const game = new MaquinaChallenge(el, (nextHud) => setHud(nextHud));
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  async function handleShare() {
    const scoreToShare = Math.max(hud.score, hud.bestScore);
    const shareText =
      lang === "es"
        ? `He conseguido ${scoreToShare} puntos en el Desafío de Máquina de CrazyPP Hub. ¿Puedes superarme? https://crazypp.kendra.es/?reto=${scoreToShare}`
        : `I scored ${scoreToShare} points in the CrazyPP Hub Máquina Challenge! Can you beat me? https://crazypp.kendra.es/?reto=${scoreToShare}`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Desafío de Máquina · CrazyPP Hub",
          text: shareText,
          url: `https://crazypp.kendra.es/?reto=${scoreToShare}`,
        });
        return;
      } catch {
        // fallback al portapapeles
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200">
            {lang === "es"
              ? "MINIJUEGO WEB · RANKING INDEPENDIENTE DE VR"
              : "WEB MINIGAME · SEPARATE FROM VR RANKINGS"}
          </span>
          <h2 className="mt-1.5 text-2xl font-extrabold text-white">
            {lang === "es" ? "Desafío de Máquina" : "Máquina Challenge"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-200">
            <Trophy className="h-3.5 w-3.5" />
            {lang === "es" ? "Récord:" : "Best:"} {hud.bestScore}
          </div>
          <button
            type="button"
            onClick={handleShare}
            className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-emerald-400 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied
              ? lang === "es"
                ? "¡Copiado!"
                : "Copied!"
              : lang === "es"
                ? "Compartir récord"
                : "Share score"}
          </button>
        </div>
      </div>

      {/* Arena 3D jugable */}
      <div className="relative h-[380px] sm:h-[430px] w-full overflow-hidden rounded-2xl border border-emerald-400/25 bg-slate-950">
        {webglOk ? (
          <div ref={mountRef} className="h-full w-full cursor-crosshair" />
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-300">
            {lang === "es"
              ? "Necesitas WebGL habilitado para jugar al Desafío de Máquina en 3D."
              : "WebGL is required to play the 3D Máquina Challenge."}
          </div>
        )}

        {/* HUD en partida */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-xl border border-white/15 bg-slate-950/85 px-3 py-1.5 text-sm font-extrabold text-white">
              {hud.score} <small className="font-normal text-slate-400">pts</small>
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/30 bg-slate-950/85 px-2.5 py-1.5 text-xs font-bold text-cyan-300">
              <Flame className="h-3.5 w-3.5" />×{hud.streak}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-1.5">
            {[0, 1, 2].map((idx) => (
              <Heart
                key={idx}
                className={`h-4 w-4 ${
                  idx < hud.lives ? "fill-rose-500 text-rose-500" : "text-slate-600"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Feedback inferior */}
        {hud.feedback && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/15 bg-slate-950/85 px-4 py-1 text-xs font-semibold text-amber-200 whitespace-nowrap">
            {hud.feedback}
          </div>
        )}

        {/* Overlay inicio / gameover */}
        {webglOk && hud.status !== "playing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-6 text-center backdrop-blur-sm">
            <h3 className="text-2xl font-extrabold text-white">
              {hud.status === "gameover"
                ? lang === "es"
                  ? `¡Desafío completado! ${hud.score} pts`
                  : `Challenge over! ${hud.score} pts`
                : lang === "es"
                  ? "Devuelve los lanzamientos de Máquina"
                  : "Return Máquina's shots"}
            </h3>
            <p className="mt-2 max-w-md text-xs sm:text-sm text-slate-300">
              {lang === "es"
                ? "Mueve tu pala con el ratón, deslizando el dedo en móvil o con ← / →. Apunta al anillo dorado en el campo de Máquina para multiplicar puntos ×3."
                : "Move your paddle with mouse, touch drag or ← / → keys. Aim for the golden ring on Máquina's side for ×3 bonus points."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => gameRef.current?.start()}
                className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-300 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {hud.status === "gameover"
                  ? lang === "es"
                    ? "Jugar otra vez"
                    : "Play again"
                  : lang === "es"
                    ? "Empezar desafío"
                    : "Start challenge"}
              </button>
              {hud.status === "gameover" && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white hover:border-amber-400 cursor-pointer"
                >
                  <Share2 className="h-4 w-4" />
                  {lang === "es" ? "Compartir" : "Share"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
