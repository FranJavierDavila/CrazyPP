"use client";

import { useMemo, useState } from "react";
import type { HubLang } from "@/config/panels";
import { resolveClubDivision, type ClubDivision } from "@/lib/club-types";
import {
  computeHubDamagePreview,
  getHubCampaignPhaseMadrid,
  getHubDivisionBuildings,
  isHubCampaignLiveEnabled,
  type HubExecutorKind,
} from "@/lib/campaign-adapter";
import { Crosshair, Shield, Sparkles, Swords } from "lucide-react";

interface ClubCampaignPanelProps {
  division?: number;
  lang: HubLang;
  onPreviewSalvo: (slotIndex: number, flightDurationMs: number) => void;
}

export function ClubCampaignPanel({
  division,
  lang,
  onPreviewSalvo,
}: ClubCampaignPanelProps) {
  const div: ClubDivision = resolveClubDivision(division);
  const buildings = useMemo(() => getHubDivisionBuildings(div), [div]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [executorKind, setExecutorKind] = useState<HubExecutorKind>("HUMAN");
  const [energy, setEnergy] = useState(200);
  const [moralePct, setMoralePct] = useState(5);

  const liveEnabled = isHubCampaignLiveEnabled();
  const phase = getHubCampaignPhaseMadrid();
  const selected = buildings[Math.min(selectedIdx, buildings.length - 1)] ?? buildings[0];

  const adjacentAuraPct = useMemo(() => {
    let sum = 0;
    for (const b of buildings) {
      if (b.slotIndex !== selected.slotIndex && b.auraValue > 0) sum += b.auraValue;
    }
    return Math.min(0.2, sum);
  }, [buildings, selected.slotIndex]);

  const preview = useMemo(
    () =>
      computeHubDamagePreview({
        building: selected,
        executorKind,
        attackerEnergy: energy,
        moraleBonusPct: moralePct,
        adjacentAuraMitigationPct: adjacentAuraPct,
        defenderEnergyFactor: 0.65,
      }),
    [selected, executorKind, energy, moralePct, adjacentAuraPct]
  );

  const phaseLabel =
    phase === "live"
      ? lang === "es"
        ? "Asedio en vivo (Sáb–Dom 15:00)"
        : "Live Siege (Sat–Sun 15:00)"
      : phase === "results"
        ? lang === "es"
          ? "Resultados del fin de semana"
          : "Weekend Results"
        : lang === "es"
          ? "Preparación (Lun–Vie)"
          : "Prep Window (Mon–Fri)";

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/75 p-2.5">
        <div className="space-y-0.5">
          <p className="font-extrabold text-amber-300 flex items-center gap-1.5">
            <Swords className="h-3.5 w-3.5" />
            {lang === "es" ? `Campaña v1.2 · División ${div}` : `Campaign v1.2 · Division ${div}`}
          </p>
          <p className="text-[11px] text-slate-300">{phaseLabel} · Europe/Madrid</p>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
            liveEnabled
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
              : "border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
          }`}
        >
          {liveEnabled ? "WS Live" : "Preview táctico"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
        <div className="rounded-lg border border-white/10 bg-slate-900/60 px-2 py-1.5 text-center">
          <p className="text-slate-400">{lang === "es" ? "Edificios" : "Buildings"}</p>
          <p className="font-extrabold text-white">{buildings.length}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-slate-900/60 px-2 py-1.5 text-center">
          <p className="text-slate-400">{lang === "es" ? "Moral máx." : "Max Morale"}</p>
          <p className="font-extrabold text-amber-300">+10% · HQ +5%</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-slate-900/60 px-2 py-1.5 text-center">
          <p className="text-slate-400">Fair Play</p>
          <p className="font-extrabold text-emerald-300">0 P2W</p>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {lang === "es" ? "Objetivos de la división" : "Division targets"}
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {buildings.map((b, idx) => (
            <button
              key={b.modelKey}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
                idx === selectedIdx
                  ? "border-amber-400 bg-amber-400/15 text-white"
                  : "border-white/10 bg-slate-900/55 text-slate-300 hover:border-white/25"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold truncate">{b.modelKey}</span>
                {b.isHq && (
                  <Shield className="h-3 w-3 shrink-0 text-amber-300" aria-label="HQ" />
                )}
                {b.auraValue > 0 && (
                  <Sparkles className="h-3 w-3 shrink-0 text-fuchsia-300" aria-label="Aura" />
                )}
              </div>
              <p className="text-[10px] text-slate-400">
                {b.maxHp} HP · d={b.distanceFactor.toFixed(2)}
                {b.auraValue > 0 ? ` · +${Math.round(b.auraValue * 100)}% aura` : ""}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-slate-900/70 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-white flex items-center gap-1">
            <Crosshair className="h-3.5 w-3.5 text-cyan-300" />
            {lang === "es" ? "Simulador de catapulta (no autoritativo)" : "Catapult preview (non-authoritative)"}
          </span>
          <span className="text-[10px] font-mono text-cyan-300">
            {preview.flightDurationMs} ms
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(["HUMAN", "WILDCARD_BOT", "SUBSTITUTE_BOT"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setExecutorKind(k)}
              className={`rounded-md border px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                executorKind === k
                  ? "border-cyan-400 bg-cyan-400/20 text-cyan-200"
                  : "border-white/10 bg-slate-950 text-slate-400"
              }`}
            >
              {k === "HUMAN" ? "HUMAN" : k === "WILDCARD_BOT" ? "WILDCARD" : "SUBSTITUTE"}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <label className="space-y-1">
            <span className="text-slate-400">
              {lang === "es" ? `Energía: ${energy}` : `Energy: ${energy}`}
            </span>
            <input
              type="range"
              min={0}
              max={250}
              step={10}
              value={energy}
              onChange={(e) => setEnergy(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">
              {lang === "es" ? `Moral: +${moralePct}%` : `Morale: +${moralePct}%`}
            </span>
            <input
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={moralePct}
              onChange={(e) => setMoralePct(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-950/75 p-2 text-center text-[11px]">
          <div>
            <p className="text-[10px] text-slate-400">{lang === "es" ? "Daño CEIL" : "CEIL Dmg"}</p>
            <p className="font-extrabold text-amber-300">{preview.effectiveDamage}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400">HP Post</p>
            <p className="font-extrabold text-white">{preview.hpAfter}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400">{lang === "es" ? "Mitigación" : "Mitigation"}</p>
            <p className="font-extrabold text-cyan-300">
              {Math.round(preview.effectiveMitigationPct * 100)}%
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 text-[10px]">
          {preview.hitMitigationCap && (
            <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-fuchsia-200">
              Tope 28%
            </span>
          )}
          {preview.hitMinDamageFloor && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">
              Suelo 25%
            </span>
          )}
          {preview.defenderEnergyDisabled && (
            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-cyan-200">
              {lang === "es" ? "Sin defenderEnergy vs Substitute" : "No defenderEnergy vs Substitute"}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onPreviewSalvo(selected.slotIndex, preview.flightDurationMs)}
          className="w-full rounded-xl bg-amber-400 py-2 font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
        >
          {lang === "es" ? "Probar salva 3D en catapulta" : "Preview 3D catapult salvo"}
        </button>
      </div>
    </div>
  );
}
