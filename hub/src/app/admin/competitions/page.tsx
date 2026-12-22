"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type {
  AmbassadorRecord,
  AnalyticsOverview,
  CompetitionSeason,
  HubTournament,
  VerifiedMatchRecord,
} from "@/lib/competition-types";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";

export default function AdminCompetitionsPage() {
  const [token, setToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [seasons, setSeasons] = useState<CompetitionSeason[]>([]);
  const [tournaments, setTournaments] = useState<HubTournament[]>([]);
  const [flaggedMatches, setFlaggedMatches] = useState<VerifiedMatchRecord[]>([]);
  const [ambassadors, setAmbassadors] = useState<AmbassadorRecord[]>([]);

  // Formularios rápidos
  const [seasonName, setSeasonName] = useState("");
  const [trnName, setTrnName] = useState("");
  const [trnFormat, setTrnFormat] = useState<"single_elim" | "round_robin">("single_elim");
  const [trnMax, setTrnMax] = useState(16);
  const [ambHandle, setAmbHandle] = useState("");
  const [ambDisplay, setAmbDisplay] = useState("");

  async function fetchData(activeToken: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/competitions", {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setError("Token de administración inválido.");
        return;
      }
      const data = (await res.json()) as {
        analytics?: AnalyticsOverview;
        seasons?: CompetitionSeason[];
        tournaments?: HubTournament[];
        flaggedMatches?: VerifiedMatchRecord[];
        ambassadors?: AmbassadorRecord[];
      };
      setAnalytics(data.analytics ?? null);
      setSeasons(data.seasons ?? []);
      setTournaments(data.tournaments ?? []);
      setFlaggedMatches(data.flaggedMatches ?? []);
      setAmbassadors(data.ambassadors ?? []);
      setAuthenticated(true);
    } catch {
      setError("Error cargando datos competitivos y analítica.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogin(e: FormEvent) {
    e.preventDefault();
    fetchData(token);
  }

  async function postAdmin(action: string, payload: unknown, okMsg: string) {
    setNotice(null);
    setError(null);
    const res = await fetch("/api/admin/competitions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, payload }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Operación fallida.");
      return false;
    }
    setNotice(okMsg);
    await fetchData(token);
    return true;
  }

  async function patchAdmin(body: Record<string, unknown>, okMsg: string) {
    setNotice(null);
    setError(null);
    const res = await fetch("/api/admin/competitions", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "No se pudo actualizar.");
      return;
    }
    setNotice(okMsg);
    await fetchData(token);
  }

  async function handleCreateSeason(e: FormEvent) {
    e.preventDefault();
    if (!seasonName.trim()) return;
    const ok = await postAdmin(
      "create_season",
      { name: seasonName.trim(), activate: true },
      "Nueva temporada creada y activada."
    );
    if (ok) setSeasonName("");
  }

  async function handleCreateTournament(e: FormEvent) {
    e.preventDefault();
    if (!trnName.trim()) return;
    const ok = await postAdmin(
      "create_tournament",
      { name: trnName.trim(), format: trnFormat, maxParticipants: trnMax },
      "Torneo publicado en la temporada activa."
    );
    if (ok) setTrnName("");
  }

  async function handleGrantAmbassador(e: FormEvent) {
    e.preventDefault();
    if (!ambHandle.trim() || !ambDisplay.trim()) return;
    const ok = await postAdmin(
      "grant_ambassador",
      { handle: ambHandle.trim(), displayName: ambDisplay.trim() },
      "Embajador registrado correctamente."
    );
    if (ok) {
      setAmbHandle("");
      setAmbDisplay("");
    }
  }

  return (
    <main className="min-h-screen px-4 py-10 sm:px-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-4 text-xs mb-2">
            <Link href="/" className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200">
              <ArrowLeft className="h-3.5 w-3.5" />
              CrazyPP Hub
            </Link>
            <Link href="/admin/beta" className="text-amber-300 hover:text-amber-200">
              Admin Beta →
            </Link>
            <Link href="/admin/users" className="text-amber-300 hover:text-amber-200">
              Admin Usuarios →
            </Link>
            <Link href="/admin/clubs" className="text-amber-300 hover:text-amber-200">
              Admin Clubes →
            </Link>
            <Link href="/admin/announcements" className="text-cyan-300 hover:text-cyan-200">
              Admin Anuncios →
            </Link>
            <Link href="/admin/telemetry" className="font-semibold text-emerald-300 hover:text-emerald-200">
              Admin Telemetría →
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            Administración · Competición, Integridad y Analítica
          </h1>
        </div>

        {authenticated && (
          <button
            type="button"
            onClick={() => fetchData(token)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
        )}
      </div>

      {!authenticated ? (
        <form onSubmit={handleLogin} className="cpp-glass max-w-md rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <Lock className="h-4 w-4" />
            Área restringida (HUB_ADMIN_TOKEN)
          </div>
          <input
            type="password"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Token de administración"
            className="w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
          />
          {error && <p className="text-xs text-rose-300">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 cursor-pointer"
          >
            {loading ? "Verificando…" : "Acceder"}
          </button>
        </form>
      ) : (
        <div className="space-y-8">
          {error && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-400/10 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-400/10 px-4 py-2.5 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          {/* Analítica agregada del ecosistema (sin PII ni tracking invasivo) */}
          {analytics && (
            <section className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Analítica agregada del ecosistema (RGPD-safe)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  ["Solicitudes Beta", analytics.beta.total, `${analytics.beta.pending} pend.`],
                  [
                    "Cuentas / VR",
                    analytics.accounts.totalUsers,
                    `${analytics.accounts.linkedVrProfiles} vinculadas`,
                  ],
                  [
                    "Clubes / Miembros",
                    analytics.clubs.totalClubs,
                    `${analytics.clubs.totalMemberships} miembros`,
                  ],
                  [
                    "Replays / Clips",
                    analytics.spectator.totalReplays,
                    `${analytics.spectator.totalHighlights} highlights`,
                  ],
                  [
                    "Partidas VR Verif.",
                    analytics.competitions.verifiedMatches,
                    `${analytics.competitions.flaggedMatches} en revisión`,
                  ],
                ].map(([label, val, sub]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-white/10 bg-slate-900/75 p-3.5 text-center space-y-0.5"
                  >
                    <p className="text-[11px] uppercase text-slate-400">{label}</p>
                    <p className="text-2xl font-extrabold text-white">{val}</p>
                    <p className="text-[11px] text-amber-300">{sub}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Cola de integridad: partidas sospechosas */}
          <section className="space-y-2">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              Cola de revisión de integridad ({flaggedMatches.length})
            </h2>
            {flaggedMatches.length === 0 ? (
              <p className="text-xs text-slate-400">
                No hay partidas sospechosas pendientes de revisión.
              </p>
            ) : (
              <div className="space-y-2">
                {flaggedMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-slate-950/80 p-4 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-white">
                        @{m.playerA.handle} ({m.playerA.score}) vs @{m.playerB.handle} (
                        {m.playerB.score}) · {m.physicsVersion} · {m.durationSec}s
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.anomalyReasons.map((reason) => (
                          <span
                            key={reason}
                            className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 text-[11px] text-rose-200"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {reason}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          patchAdmin(
                            { action: "review_match", matchId: m.id, decision: "approve" },
                            "Partido aprobado y Glicko-2 actualizado."
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 font-bold text-slate-950 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aprobar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchAdmin(
                            { action: "review_match", matchId: m.id, decision: "void" },
                            "Partido anulado sin afectar ratings."
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 font-bold text-rose-200 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Anular
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Gestión de Temporadas y Torneos */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Nueva temporada */}
            <form
              onSubmit={handleCreateSeason}
              className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 space-y-3"
            >
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                <Trophy className="h-4 w-4 text-amber-300" />
                Temporadas ({seasons.length})
              </h3>
              <div className="flex gap-2">
                <input
                  value={seasonName}
                  onChange={(e) => setSeasonName(e.target.value)}
                  placeholder="Ej. Temporada 2 · Primavera VR"
                  className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Activar
                </button>
              </div>
              <ul className="space-y-1 text-xs text-slate-300">
                {seasons.map((s) => (
                  <li key={s.id} className="flex justify-between rounded-lg bg-white/5 px-3 py-1.5">
                    <span className="font-semibold text-white">{s.name}</span>
                    <span className="font-mono text-amber-300">{s.status}</span>
                  </li>
                ))}
              </ul>
            </form>

            {/* Nuevo torneo */}
            <form
              onSubmit={handleCreateTournament}
              className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-white">
                Torneos ({tournaments.length})
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={trnName}
                  onChange={(e) => setTrnName(e.target.value)}
                  placeholder="Nombre del torneo"
                  className="col-span-2 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <select
                  value={trnFormat}
                  onChange={(e) =>
                    setTrnFormat(e.target.value as "single_elim" | "round_robin")
                  }
                  className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  <option value="single_elim">Eliminación directa</option>
                  <option value="round_robin">Liga Round-Robin</option>
                </select>
                <input
                  type="number"
                  min={2}
                  max={64}
                  value={trnMax}
                  onChange={(e) => setTrnMax(Number(e.target.value) || 16)}
                  className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Crear torneo
              </button>

              {tournaments.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  {tournaments.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">{t.name}</p>
                        <p className="text-slate-400">
                          {t.format} · {t.participants.length}/{t.maxParticipants} · {t.status}
                        </p>
                      </div>
                      {t.status === "open" && t.participants.length >= 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            patchAdmin(
                              { action: "start_tournament", tournamentId: t.id },
                              `Torneo "${t.name}" iniciado con brackets generados.`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 font-bold text-slate-950 cursor-pointer"
                        >
                          <Play className="h-3 w-3" />
                          Iniciar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>

          {/* Programa de Embajadores */}
          <section className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 space-y-3">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
              <Sparkles className="h-4 w-4 text-amber-300" />
              Programa de Embajadores ({ambassadors.length})
            </h3>
            <form onSubmit={handleGrantAmbassador} className="flex flex-wrap gap-2">
              <input
                value={ambHandle}
                onChange={(e) => setAmbHandle(e.target.value)}
                placeholder="Handle (sin @)"
                className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <input
                value={ambDisplay}
                onChange={(e) => setAmbDisplay(e.target.value)}
                placeholder="Nombre visible"
                className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
              >
                Nombrar embajador
              </button>
            </form>
            {ambassadors.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {ambassadors.map((a) => (
                  <div
                    key={a.handle}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/70 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">
                        {a.displayName} <span className="text-slate-400">@{a.handle}</span>
                      </p>
                      <p className="font-mono text-[11px] text-amber-300">
                        Código: {a.referralCode} · {a.active ? "Activo" : "Inactivo"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        patchAdmin(
                          {
                            action: "toggle_ambassador",
                            handle: a.handle,
                            active: !a.active,
                          },
                          `Estado de @${a.handle} actualizado.`
                        )
                      }
                      className="rounded-lg bg-white/10 px-2.5 py-1 text-slate-200 cursor-pointer"
                    >
                      {a.active ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
