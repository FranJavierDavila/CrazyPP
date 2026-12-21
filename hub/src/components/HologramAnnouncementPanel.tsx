"use client";

import type { HubLang } from "@/config/panels";
import {
  CATEGORY_LABELS,
  type AnnouncementRecord,
} from "@/lib/announcement-types";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  Radio,
  Volume2,
  X,
} from "lucide-react";

interface HologramAnnouncementPanelProps {
  announcement: AnnouncementRecord;
  index: number;
  total: number;
  lang: HubLang;
  exiting: boolean;
  paused: boolean;
  progress: number; // 0..1
  onHoverChange: (hovered: boolean) => void;
  onMediaInteract: (playing: boolean) => void;
  onTogglePause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onCta: (announcement: AnnouncementRecord) => void;
}

export function HologramAnnouncementPanel({
  announcement,
  index,
  total,
  lang,
  exiting,
  paused,
  progress,
  onHoverChange,
  onMediaInteract,
  onTogglePause,
  onPrev,
  onNext,
  onClose,
  onCta,
}: HologramAnnouncementPanelProps) {
  const catMeta = CATEGORY_LABELS[announcement.category] ?? CATEGORY_LABELS.event;
  const accent = announcement.accentHex || catMeta.accent;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-3 sm:px-6 pb-10 md:px-[260px] lg:px-[295px] xl:px-[330px]"
      role="region"
      aria-live="polite"
      aria-label={lang === "es" ? "Anuncio holográfico de Máquina" : "Máquina Holographic Announcement"}
    >
      <article
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className={`pointer-events-auto cpp-holo-panel w-full max-w-[560px] max-h-[82vh] overflow-hidden rounded-3xl flex flex-col ${
          exiting ? "cpp-holo-dissolve" : "cpp-holo-emerge"
        }`}
        style={{
          borderColor: `${accent}88`,
          boxShadow: `0 0 46px ${accent}33, 0 24px 60px rgba(0,0,0,0.68), inset 0 0 28px ${accent}1a`,
        }}
      >
        {/* Capa sutil de scanlines holográficas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 cpp-holo-scanlines opacity-75"
        />

        {/* Escuadras HUD en las 4 esquinas */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 border-l-2 border-t-2"
          style={{ borderColor: accent }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 border-r-2 border-t-2"
          style={{ borderColor: accent }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2"
          style={{ borderColor: accent }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 border-b-2 border-r-2"
          style={{ borderColor: accent }}
        />

        {/* Cabecera HUD */}
        <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
              style={{ backgroundColor: `${accent}26`, color: accent }}
            >
              <Radio className="h-3 w-3 animate-pulse" />
              {announcement.badge || catMeta[lang]}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300/80">
              {lang === "es" ? "PROYECCIÓN DE MÁQUINA" : "MÁQUINA PROJECTION"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "es" ? "Cerrar anuncio y volver a Máquina" : "Close announcement"}
            className="cpp-focus-ring inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-950/60 px-2 py-1 text-[11px] font-bold text-slate-200 hover:border-cyan-400/60 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {lang === "es" ? "Máquina" : "Close"}
            </span>
          </button>
        </div>

        {/* Contenido multimedia + texto scrollable */}
        <div className="relative z-10 overflow-y-auto px-4 py-4 sm:px-5 space-y-3.5">
          {/* Contenedor multimedia adaptable (imagen / vídeo / audio) */}
          {announcement.mediaKind === "image" && announcement.mediaUrl && (
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-slate-950/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={announcement.mediaUrl}
                alt={announcement.title}
                className="w-full max-h-[210px] sm:max-h-[235px] object-cover"
              />
            </div>
          )}

          {announcement.mediaKind === "video" && announcement.mediaUrl && (
            <div className="relative overflow-hidden rounded-2xl border border-cyan-400/30 bg-black">
              <video
                key={announcement.mediaUrl}
                src={announcement.mediaUrl}
                controls
                playsInline
                autoPlay
                muted
                onPlay={() => onMediaInteract(true)}
                onPause={() => onMediaInteract(false)}
                onEnded={() => onMediaInteract(false)}
                className="w-full max-h-[235px] object-contain"
              />
            </div>
          )}

          {announcement.mediaKind === "audio" && announcement.mediaUrl && (
            <div className="rounded-2xl border border-cyan-400/30 bg-slate-950/75 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Volume2 className="h-4 w-4" />
                <span>
                  {lang === "es" ? "Transmisión de audio" : "Audio Broadcast"}
                </span>
              </div>
              <audio
                key={announcement.mediaUrl}
                src={announcement.mediaUrl}
                controls
                onPlay={() => onMediaInteract(true)}
                onPause={() => onMediaInteract(false)}
                onEnded={() => onMediaInteract(false)}
                className="w-full h-9"
              />
            </div>
          )}

          {/* Título, subtítulo y cuerpo */}
          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-xl font-extrabold leading-tight text-white">
              {announcement.title}
            </h2>
            {announcement.subtitle && (
              <p className="text-xs sm:text-sm font-semibold" style={{ color: accent }}>
                {announcement.subtitle}
              </p>
            )}
            <p className="text-xs sm:text-sm leading-relaxed text-slate-200 whitespace-pre-line">
              {announcement.body}
            </p>
          </div>

          {/* Audio complementario opcional junto a texto/imagen */}
          {announcement.mediaKind !== "audio" && announcement.audioUrl && (
            <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/65 px-3 py-2">
              <Volume2 className="h-4 w-4 shrink-0 text-cyan-300" />
              <audio
                key={announcement.audioUrl}
                src={announcement.audioUrl}
                controls
                onPlay={() => onMediaInteract(true)}
                onPause={() => onMediaInteract(false)}
                onEnded={() => onMediaInteract(false)}
                className="w-full h-8"
              />
            </div>
          )}
        </div>

        {/* Pie de controles + CTA + barra de tiempo holográfica */}
        <div className="relative z-10 border-t border-white/10 px-4 py-3 sm:px-5 space-y-2.5 bg-slate-950/45">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {announcement.ctaAction !== "none" && announcement.ctaLabel ? (
              <button
                type="button"
                onClick={() => onCta(announcement)}
                className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:brightness-110 cursor-pointer"
                style={{ backgroundColor: accent }}
              >
                {announcement.ctaLabel}
                {announcement.ctaAction === "url" && (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <span className="text-[11px] font-mono text-slate-400">
                {index + 1} / {total}
              </span>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={paused ? "Reanudar temporizador" : "Pausar temporizador"}
                className="cpp-focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900/75 text-slate-200 hover:border-cyan-400/60 cursor-pointer"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>

              {total > 1 && (
                <>
                  <button
                    type="button"
                    onClick={onPrev}
                    aria-label={lang === "es" ? "Anuncio anterior" : "Previous announcement"}
                    className="cpp-focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900/75 text-slate-200 hover:border-cyan-400/60 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    aria-label={lang === "es" ? "Siguiente anuncio" : "Next announcement"}
                    className="cpp-focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900/75 text-slate-200 hover:border-cyan-400/60 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Barra de progreso holográfica */}
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full transition-[width] duration-100 ease-linear"
              style={{
                width: `${Math.max(0, Math.min(100, (1 - progress) * 100))}%`,
                backgroundColor: accent,
                boxShadow: `0 0 10px ${accent}`,
              }}
            />
          </div>
        </div>
      </article>
    </div>
  );
}
