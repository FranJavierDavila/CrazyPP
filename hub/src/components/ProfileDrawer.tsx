"use client";

import { useState } from "react";
import Link from "next/link";
import type { HubLang } from "@/config/panels";
import { AVAILABLE_AVATARS, type PlayerProfile } from "@/config/avatars";
import {
  X,
  User,
  QrCode,
  Shield,
  Download,
  LogOut,
  Unlink,
  ExternalLink,
  Coins,
  Check,
} from "lucide-react";

export interface MePayload {
  authenticated: boolean;
  account?: { id: string; email: string; role: string; createdAt: string };
  profile?: PlayerProfile;
  activeSessionCount?: number;
  links?: Array<{
    id: string;
    localSlotId: string;
    deviceLabel: string;
    localDisplayName: string;
    linkedAt: string;
    lastSyncAt?: string;
  }>;
  progress?: {
    syncSeq: number;
    coinsBalance: number;
    won: number;
    lost: number;
    xp: number;
    bestStreak: number;
    bestRally: number;
    aces: number;
    comprasCount: number;
    achievementsCount: number;
    recentLedger: Array<{
      idempotencyKey: string;
      delta: number;
      reason: string;
      createdAt: string;
    }>;
    updatedAt: string;
  };
}

interface ProfileDrawerProps {
  open: boolean;
  lang: HubLang;
  me: MePayload;
  onClose: () => void;
  onRefresh: () => void;
}

export function ProfileDrawer({
  open,
  lang,
  me,
  onClose,
  onRefresh,
}: ProfileDrawerProps) {
  const [tab, setTab] = useState<"profile" | "devices" | "progress">("profile");
  const [displayName, setDisplayName] = useState(me.profile?.displayName ?? "");
  const [countryIso2, setCountryIso2] = useState(me.profile?.countryIso2 ?? "");
  const [avatarId, setAvatarId] = useState(me.profile?.avatarId ?? "none");
  const [privacy, setPrivacy] = useState(
    me.profile?.privacy ?? {
      profilePublic: true,
      showStats: true,
      showActivity: true,
      showClub: true,
      allowInvites: true,
      blockedHandles: [],
    }
  );
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  if (!open || !me.authenticated || !me.profile || !me.account) return null;

  async function handleSaveProfile() {
    setSaving(true);
    setSavedOk(false);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          countryIso2,
          avatarId,
          privacy,
        }),
      });
      if (res.ok) {
        setSavedOk(true);
        onRefresh();
        setTimeout(() => setSavedOk(false), 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUnlink(linkId: string) {
    const res = await fetch("/api/link/unlink", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkId }),
    });
    if (res.ok) onRefresh();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    onRefresh();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Perfil de jugador"
    >
      <div className="cpp-glass flex h-full w-full max-w-lg flex-col text-white">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-base font-extrabold text-white">{me.profile.displayName}</p>
            <p className="text-xs text-cyan-300">
              @{me.profile.handle} · {me.account.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar perfil"
            className="cpp-focus-ring rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-white/10 px-4 py-2 bg-slate-900/50">
          {(
            [
              ["profile", lang === "es" ? "Perfil y Privacidad" : "Profile & Privacy", User],
              ["devices", lang === "es" ? "Visores VR / QR" : "VR Headsets / QR", QrCode],
              ["progress", lang === "es" ? "Progreso" : "Progress", Coins],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold cursor-pointer ${
                tab === id
                  ? "bg-amber-400 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === "profile" && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-2.5 text-xs">
                <span className="text-slate-300">
                  {lang === "es" ? "Enlace público:" : "Public profile:"}
                </span>
                <Link
                  href={`/u/${me.profile.handle}`}
                  className="inline-flex items-center gap-1 font-bold text-cyan-300 hover:text-cyan-200"
                >
                  /u/{me.profile.handle}
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {lang === "es" ? "Nombre visible" : "Display name"}
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {lang === "es" ? "País (ISO-2, ej. ES)" : "Country (ISO-2)"}
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={countryIso2}
                    onChange={(e) => setCountryIso2(e.target.value.toUpperCase())}
                    placeholder="ES"
                    className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white uppercase"
                  />
                </div>
              </div>

              {/* Selector de avatares reales de CrazyPP (sin imponer avatar humano) */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-300">
                  {lang === "es"
                    ? "Representación / Avatar (opcional)"
                    : "Representation / Avatar (optional)"}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {AVAILABLE_AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarId(av.id)}
                      className={`flex flex-col items-center rounded-xl border p-2 text-[11px] cursor-pointer ${
                        avatarId === av.id
                          ? "border-amber-400 bg-amber-400/15 text-amber-200 font-bold"
                          : "border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/30"
                      }`}
                    >
                      {av.image ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={av.image}
                          alt={av.label}
                          className="h-11 w-11 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-slate-500 text-slate-400">
                          —
                        </div>
                      )}
                      <span className="mt-1 truncate w-full text-center">{av.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Controles de privacidad */}
              <div className="space-y-2 rounded-2xl border border-white/10 bg-slate-900/50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Shield className="h-3.5 w-3.5" />
                  {lang === "es" ? "Controles de privacidad" : "Privacy controls"}
                </p>
                {(
                  [
                    ["profilePublic", lang === "es" ? "Perfil público visible" : "Public profile visible"],
                    ["showStats", lang === "es" ? "Mostrar estadísticas" : "Show statistics"],
                    ["showActivity", lang === "es" ? "Mostrar actividad" : "Show activity"],
                    ["showClub", lang === "es" ? "Mostrar club" : "Show club"],
                    ["allowInvites", lang === "es" ? "Permitir invitaciones" : "Allow invites"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between text-xs text-slate-200 cursor-pointer py-1"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={privacy[key]}
                      onChange={(e) =>
                        setPrivacy((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                ))}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveProfile}
                className="cpp-focus-ring w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                {savedOk ? (
                  <>
                    <Check className="h-4 w-4" />
                    {lang === "es" ? "Guardado" : "Saved"}
                  </>
                ) : saving ? (
                  "Guardando…"
                ) : lang === "es" ? (
                  "Guardar cambios"
                ) : (
                  "Save changes"
                )}
              </button>
            </>
          )}

          {tab === "devices" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-4 space-y-2">
                <p className="text-sm font-bold text-cyan-200">
                  {lang === "es"
                    ? "Vincular un perfil local de Meta Quest por QR"
                    : "Link a Meta Quest local profile via QR"}
                </p>
                <p className="text-xs text-slate-300">
                  {lang === "es"
                    ? "Un mismo casco puede alojar varios perfiles locales (pp1..pp5) pertenecientes a jugadores distintos. Nunca se vincula nada sin tu confirmación explícita."
                    : "One headset can host multiple local profiles (pp1..pp5) belonging to different players. Nothing is ever linked without explicit confirmation."}
                </p>
                <Link
                  href="/link"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300"
                >
                  <QrCode className="h-4 w-4" />
                  {lang === "es" ? "Introducir código QR del visor" : "Enter headset QR code"}
                </Link>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {lang === "es" ? "Perfiles locales vinculados" : "Linked local profiles"} (
                  {me.links?.length ?? 0})
                </h3>
                {!me.links || me.links.length === 0 ? (
                  <p className="rounded-xl border border-white/10 bg-slate-900/50 p-4 text-xs text-slate-400">
                    {lang === "es"
                      ? "Todavía no has vinculado ningún perfil local de Meta Quest."
                      : "You have not linked any Meta Quest local profile yet."}
                  </p>
                ) : (
                  me.links.map((lk) => (
                    <div
                      key={lk.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/70 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">
                          {lk.localDisplayName}{" "}
                          <span className="text-xs font-mono text-cyan-300">
                            ({lk.localSlotId})
                          </span>
                        </p>
                        <p className="text-xs text-slate-400">
                          {lk.deviceLabel} · Sync:{" "}
                          {lk.lastSyncAt
                            ? new Date(lk.lastSyncAt).toLocaleString("es-ES")
                            : "—"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUnlink(lk.id)}
                        className="cpp-focus-ring inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                      >
                        <Unlink className="h-3.5 w-3.5" />
                        {lang === "es" ? "Desvincular" : "Unlink"}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "progress" && me.progress && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-center">
                  <p className="text-[10px] uppercase text-amber-200">Monedas (Ledger)</p>
                  <p className="text-xl font-extrabold text-white">
                    {me.progress.coinsBalance}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center">
                  <p className="text-[10px] uppercase text-slate-400">Victorias</p>
                  <p className="text-xl font-extrabold text-white">{me.progress.won}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center">
                  <p className="text-[10px] uppercase text-slate-400">Mejor racha</p>
                  <p className="text-xl font-extrabold text-cyan-300">
                    {me.progress.bestStreak}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Últimos asientos del ledger de monedas (antiduplicación)
                </p>
                {me.progress.recentLedger.length === 0 ? (
                  <p className="text-xs text-slate-400">Sin movimientos registrados aún.</p>
                ) : (
                  <div className="space-y-1.5">
                    {me.progress.recentLedger.map((entry) => (
                      <div
                        key={entry.idempotencyKey}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-xs"
                      >
                        <span className="text-slate-300">{entry.reason}</span>
                        <span
                          className={`font-extrabold ${
                            entry.delta >= 0 ? "text-emerald-300" : "text-rose-300"
                          }`}
                        >
                          {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href="/api/account/export"
                  className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-cyan-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  {lang === "es" ? "Exportar mis datos (RGPD)" : "Export my data (GDPR)"}
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-4 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Sesiones activas: {me.activeSessionCount ?? 1}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-rose-400 hover:text-rose-200 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {lang === "es" ? "Cerrar sesión" : "Sign out"}
          </button>
        </div>
      </div>
    </div>
  );
}
