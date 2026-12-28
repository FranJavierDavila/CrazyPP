"use client";

import showcase from "@/content/showcase.json";
import type { HubLang, HubSectionId } from "@/config/panels";
import { ArrowRight, Sparkles, Gamepad2, Glasses } from "lucide-react";

interface DiscoverSectionProps {
  lang: HubLang;
  authenticated?: boolean;
  onNavigate: (section: HubSectionId) => void;
  onOpenBeta: () => void;
}

export function DiscoverSection({
  lang,
  authenticated = false,
  onNavigate,
  onOpenBeta,
}: DiscoverSectionProps) {
  const hero = showcase.hero[lang];

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr] items-center">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold tracking-wider text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            {hero.eyebrow}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {hero.title}
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-slate-300">
            {hero.summary}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate("enter-vr")}
              className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300 cursor-pointer"
            >
              <Glasses className="h-4 w-4" />
              {lang === "es" ? "Entrar en CrazyPP VR" : "Launch CrazyPP VR"}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("play-web")}
              className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
            >
              <Gamepad2 className="h-4 w-4" />
              {lang === "es" ? "Probar sin visor" : "Play without VR"}
            </button>
            <button
              type="button"
              onClick={onOpenBeta}
              className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-amber-400/60 cursor-pointer"
            >
              {lang === "es" ? "Solicitar acceso Beta" : "Request Beta Access"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-cyan-400/25 bg-slate-950/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/droide/droide_focused.jpg"
            alt="Máquina en modo competitivo"
            className="h-56 w-full object-cover object-top"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
              {lang === "es" ? "Anfitrión del Hub" : "Hub Host"}
            </p>
            <p className="text-sm font-bold text-white">
              {lang === "es"
                ? "Máquina — Primer rival IA y guía interactivo"
                : "Máquina — First AI Rival & Interactive Guide"}
            </p>
          </div>
        </div>
      </div>

      {/* Pilares técnicos */}
      <div className="grid gap-4 sm:grid-cols-2">
        {showcase.pillars.map((pillar) => {
          const copy = pillar[lang];
          return (
            <div
              key={pillar.id}
              className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 transition hover:border-white/25"
            >
              <div
                className="mb-2 h-1 w-10 rounded-full"
                style={{ backgroundColor: pillar.accent }}
              />
              <h3 className="text-base font-bold text-white">{copy.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                {copy.body}
              </p>
            </div>
          );
        })}
      </div>

      {/* Galería real de rivales IA */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">
            {lang === "es"
              ? "Rivales IA y personalidades del universo CrazyPP"
              : "AI Rivals & Personalities of CrazyPP"}
          </h3>
          {authenticated && (
            <button
              type="button"
              onClick={() => onNavigate("club")}
              className="cpp-focus-ring text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              {lang === "es" ? "Descubrir clubes →" : "Discover clubs →"}
            </button>
          )}
        </div>
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          {showcase.rivals.map((rival) => {
            const copy = rival[lang];
            return (
              <div
                key={rival.id}
                className="flex flex-col items-center rounded-xl border border-white/10 bg-slate-950/60 p-3 text-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={rival.image}
                  alt={copy.name}
                  className="h-20 w-20 rounded-full border border-amber-400/35 object-cover"
                />
                <p className="mt-2 text-sm font-bold text-white">{copy.name}</p>
                <p className="text-[11px] font-medium text-amber-300/90">
                  {copy.role}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">
                  {copy.style}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
