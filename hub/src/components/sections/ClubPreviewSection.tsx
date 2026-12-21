"use client";

import type { HubLang } from "@/config/panels";
import { Users, Shield, MessageSquare, Sparkles } from "lucide-react";

interface ClubPreviewSectionProps {
  lang: HubLang;
  onOpenBeta: () => void;
}

export function ClubPreviewSection({ lang, onOpenBeta }: ClubPreviewSectionProps) {
  const roles =
    lang === "es"
      ? [
          { name: "Propietario", desc: "Control total del club, configuración, transferencia y roles." },
          { name: "Capitán", desc: "Organiza retos, eventos de club y modera las comunicaciones." },
          { name: "Reclutador", desc: "Gestiona enlaces de invitación y solicitudes de ingreso." },
          { name: "Miembro", desc: "Participa en la sala 3D, chat compartido VR/web y retos." },
        ]
      : [
          { name: "Owner", desc: "Full club control, configuration, ownership transfer & roles." },
          { name: "Captain", desc: "Organizes challenges, club events & moderates channels." },
          { name: "Recruiter", desc: "Manages invite codes & membership requests." },
          { name: "Member", desc: "Joins the 3D club room, shared VR/web chat & challenges." },
        ];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-center">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
            <Sparkles className="h-3.5 w-3.5" />
            {lang === "es"
              ? "EN PREPARACIÓN · FASE 3 DEL ECOSISTEMA"
              : "COMING IN PHASE 3 OF THE ECOSYSTEM"}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {lang === "es"
              ? "Salas 3D de Club y chat compartido entre VR y Web"
              : "3D Club Rooms & Shared VR/Web Chat"}
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-slate-300">
            {lang === "es"
              ? "Los clubes de CrazyPP mantendrán viva a tu comunidad incluso fuera del visor. Cada club tendrá su propia sala 3D personalizable, escudo, lema, actividad real de miembros y un único chat compartido entre jugadores en Meta Quest y usuarios en ordenador o móvil."
              : "CrazyPP clubs will keep your community alive even outside the headset. Every club gets a customizable 3D social room, crest, motto, real member activity and a unified chat shared across Meta Quest, desktop and mobile."}
          </p>
          <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-xs sm:text-sm text-amber-100">
            {lang === "es"
              ? "Transparencia de MVP: el sistema de cuentas globales (Fase 2) y la persistencia de clubes y chat (Fase 3) están en desarrollo. No mostramos salas ni estados de presencia simulados."
              : "MVP transparency: global accounts (Phase 2) and persistent clubs/chat (Phase 3) are in active roadmap. We do not display fake rooms or simulated presence."}
          </p>
          <button
            type="button"
            onClick={onOpenBeta}
            className="cpp-focus-ring inline-flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-violet-400 cursor-pointer"
          >
            <Users className="h-4 w-4" />
            {lang === "es"
              ? "Reservar plaza como fundador de club en la Beta"
              : "Reserve Club Founder interest in Beta"}
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-violet-400/25 bg-slate-950/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/clubs/clan_preview.jpg"
            alt="Arte conceptual de clubes CrazyPP"
            className="h-60 w-full object-cover"
          />
          <div className="p-4 flex items-center justify-between text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-violet-200">
              <MessageSquare className="h-3.5 w-3.5" />
              {lang === "es" ? "Chat WebSocket compartido VR ↔ Web" : "Shared VR ↔ Web WebSocket Chat"}
            </span>
            <span className="text-slate-400">
              {lang === "es" ? "Públicos · Privados · Cerrados" : "Public · Private · Closed"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {roles.map((r) => (
          <div
            key={r.name}
            className="rounded-xl border border-white/10 bg-slate-900/60 p-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-violet-200">
              <Shield className="h-4 w-4 text-violet-400" />
              {r.name}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{r.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
