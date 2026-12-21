"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { HubLang } from "@/config/panels";
import {
  TIER_META,
  type CompetitionOverviewPayload,
} from "@/lib/competition-types";
import {
  Award,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from "lucide-react";

interface CompetitionsSectionProps {
  lang: HubLang;
  onOpenBeta: () => void;
}

type CompetitionTab = "leaderboard" | "clubs" | "tournaments" | "history";

interface ExternalServerTournament {
  id: string;
  name?: string;
  format?: string;
  status?: string;
  participants?: unknown[];
}

export function CompetitionsSection({ lang, onOpenBeta }: CompetitionsSectionProps) {
  const [tab, setTab] = useState<CompetitionTab>("leaderboard");
  const [overview, setOverview] = useState<CompetitionOverviewPayload | null>(null);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [externalTournaments, setExternalTournaments] = useState<ExternalServerTournament[]>([]);

  const loadOverview = useCallback(async (seasonId?: string) => {
    setLoading(true);
    try {
      const qs = seasonId ? `?seasonId=${encodeURIComponent(seasonId)}` : "";
      const res = await fetch(`/api/competitions/overview${qs}`);
      if (res.ok) {
        const data = (await res.json()) as CompetitionOverviewPayload & { ok?: boolean };
        setOverview(data);
        if (!seasonId && data.activeSeason?.id) {
          setSelectedSeasonId(data.activeSeason.id);
        }
      }
    } catch {
      // Silencioso en caso de desconexión temporal
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const apiBase = process.env.NEXT_PUBLIC_GAME_API_URL;
    if (!apiBase) return;
    let active = true;
    fetch(`${apiBase.replace(/\/$/, "")}/tournaments`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data)
          ? (data as ExternalServerTournament[])
          : Array.isArray(data?.tournaments)
            ? (data.tournaments as ExternalServerTournament[])
            : [];
        setExternalTournaments(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleJoinTournament(tournamentId: string) {
    setJoiningId(tournamentId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/competitions/tournaments/${tournamentId}/join`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text:
            data.error ??
            (lang === "es"
              ? "Inicia sesión en tu cuenta CrazyPP para inscribirte."
              : "Sign in to your CrazyPP account to join."),
        });
      } else {
        setFeedback({
          type: "ok",
          text:
            lang === "es"
              ? "¡Inscripción confirmada en el torneo!"
              : "Tournament registration confirmed!",
        });
        await loadOverview(selectedSeasonId || undefined);
      }
    } catch {
      setFeedback({
        type: "err",
        text: lang === "es" ? "Error de red al inscribirse." : "Network error while joining.",
      });
    } finally {
      setJoiningId(null);
    }
  }

  function handleSeasonChange(nextId: string) {
    setSelectedSeasonId(nextId);
    loadOverview(nextId);
  }

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            {lang === "es"
              ? "ECOSISTEMA COMPETITIVO VR · GLICKO-2 VERIFICADO"
              : "VR COMPETITIVE ECOSYSTEM · VERIFIED GLICKO-2"}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {lang === "es"
              ? "Competiciones, Temporadas y Rankings"
              : "Competitions, Seasons & Rankings"}
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            {lang === "es"
              ? "Rankings oficiales de CrazyPP VR calculados con Glicko-2, separados estrictamente de los minijuegos web y validados en servidor con control de integridad física PAL1."
              : "Official CrazyPP VR rankings powered by Glicko-2, strictly separated from web minigames and server-validated with PAL1 physics integrity checks."}
          </p>
        </div>

        {/* Selector de temporada */}
        {overview && overview.seasons.length > 0 && (
          <div className="rounded-xl border border-white/12 bg-slate-900/75 px-3.5 py-2.5 space-y-1 min-w-[220px]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {lang === "es" ? "Temporada" : "Season"}
            </p>
            <select
              value={selectedSeasonId || overview.activeSeason.id}
              onChange={(e) => handleSeasonChange(e.target.value)}
              className="w-full bg-transparent text-xs sm:text-sm font-bold text-amber-300 outline-none cursor-pointer"
            >
              {overview.seasons.map((s) => (
                <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                  {s.name} ({s.status === "active" ? "Activa" : s.status})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            ["leaderboard", Trophy, lang === "es" ? "Ranking Individual" : "Individual Ranking"],
            ["clubs", Users, lang === "es" ? "Ranking de Clubes" : "Club Standings"],
            ["tournaments", Calendar, lang === "es" ? "Torneos y Brackets" : "Tournaments & Brackets"],
            ["history", ShieldCheck, lang === "es" ? "Historial Verificado" : "Verified History"],
          ] as const
        ).map(([id, Icon, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              tab === id
                ? "bg-amber-400 text-slate-950"
                : "border border-white/12 bg-slate-900/60 text-slate-300 hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-200"
              : "border-rose-400/35 bg-rose-400/10 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading && !overview ? (
        <p className="text-sm text-slate-400 py-8 text-center">
          {lang === "es" ? "Cargando datos competitivos…" : "Loading competitive data…"}
        </p>
      ) : (
        <>
          {/* TAB 1: RANKING INDIVIDUAL GLICKO-2 */}
          {tab === "leaderboard" && (
            <div className="space-y-4">
              {overview && overview.leaderboard.length > 0 ? (
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/75">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-white/10 bg-slate-900/80 text-slate-300">
                      <tr>
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">{lang === "es" ? "Jugador" : "Player"}</th>
                        <th className="px-4 py-3">{lang === "es" ? "Liga" : "Tier"}</th>
                        <th className="px-4 py-3">Glicko-2</th>
                        <th className="px-4 py-3">RD</th>
                        <th className="px-4 py-3">V-D</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-slate-200">
                      {overview.leaderboard.map((p, idx) => {
                        const tier = TIER_META[p.tier];
                        return (
                          <tr key={p.accountId}>
                            <td className="px-4 py-3 font-mono font-bold text-amber-300">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3">
                              <Link
                                href={`/u/${p.handle}`}
                                className="font-bold text-white hover:text-cyan-300"
                              >
                                {p.displayName}
                              </Link>
                              <span className="ml-2 text-xs text-slate-400">@{p.handle}</span>
                              {p.clubTag && (
                                <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                                  [{p.clubTag}]
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                style={{
                                  backgroundColor: `${tier.accent}22`,
                                  color: tier.accent,
                                }}
                              >
                                {lang === "es" ? tier.labelEs : tier.labelEn}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono font-extrabold text-white">
                              {Math.round(p.rating)}
                              {p.provisional && (
                                <span
                                  title={
                                    lang === "es"
                                      ? "Rating provisional (< 5 partidas)"
                                      : "Provisional rating (< 5 matches)"
                                  }
                                  className="ml-1 text-[10px] text-slate-400"
                                >
                                  (P)
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-400">
                              ±{Math.round(p.rd)}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              <span className="text-emerald-300">{p.wins}</span>
                              <span className="text-slate-500">-</span>
                              <span className="text-rose-300">{p.losses}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/12 bg-slate-950/65 p-6 text-center space-y-3">
                  <Award className="h-8 w-8 text-amber-300 mx-auto" />
                  <h3 className="text-base font-bold text-white">
                    {lang === "es"
                      ? "Clasificación oficial lista · Sin partidas verificadas aún"
                      : "Official leaderboard ready · No verified matches yet"}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
                    {lang === "es"
                      ? "Para mantener la integridad competitiva, el Hub nunca inventa jugadores ni puntuaciones. En cuanto el servidor autoritativo VR registre los primeros enfrentamientos homologados, aparecerán aquí automáticamente."
                      : "To protect competitive integrity, the Hub never fabricates players or ratings. As soon as the authoritative VR server records the first verified matches, they will appear here automatically."}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenBeta}
                    className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                  >
                    {lang === "es" ? "Solicitar acceso Beta VR" : "Request VR Beta Access"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RANKING DE CLUBES */}
          {tab === "clubs" && (
            <div className="space-y-4">
              {overview && overview.clubStandings.length > 0 ? (
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/75">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-white/10 bg-slate-900/80 text-slate-300">
                      <tr>
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Club</th>
                        <th className="px-4 py-3">{lang === "es" ? "Activos" : "Active"}</th>
                        <th className="px-4 py-3">{lang === "es" ? "Media Glicko-2" : "Avg Glicko-2"}</th>
                        <th className="px-4 py-3">{lang === "es" ? "Victorias" : "Wins"}</th>
                        <th className="px-4 py-3">{lang === "es" ? "Puntos" : "Points"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-slate-200">
                      {overview.clubStandings.map((c, idx) => (
                        <tr key={c.clubId}>
                          <td className="px-4 py-3 font-mono font-bold text-amber-300">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-bold text-white">
                            <span className="mr-2 rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-xs text-amber-300">
                              [{c.clubTag}]
                            </span>
                            {c.clubName}
                          </td>
                          <td className="px-4 py-3">{c.activePlayers}</td>
                          <td className="px-4 py-3 font-mono">{Math.round(c.averageRating)}</td>
                          <td className="px-4 py-3 font-mono text-emerald-300">
                            {c.totalWins}/{c.totalMatches}
                          </td>
                          <td className="px-4 py-3 font-mono font-extrabold text-cyan-300">
                            {c.seasonPoints}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/12 bg-slate-950/65 p-6 text-center space-y-2">
                  <Users className="h-7 w-7 text-cyan-300 mx-auto" />
                  <p className="text-sm font-bold text-white">
                    {lang === "es"
                      ? "Liga de Clubes preparada para la Temporada 1"
                      : "Club League ready for Season 1"}
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {lang === "es"
                      ? "Los puntos de club se calculan automáticamente a partir de la media Glicko-2 y las victorias verificadas de sus miembros en CrazyPP VR."
                      : "Club points are automatically aggregated from members' verified VR Glicko-2 average and match wins."}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TORNEOS Y BRACKETS */}
          {tab === "tournaments" && (
            <div className="space-y-4">
              {overview && overview.tournaments.length > 0 ? (
                <div className="grid gap-4">
                  {overview.tournaments.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-2xl border border-white/12 bg-slate-950/70 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 uppercase">
                              {t.format === "single_elim" ? "Eliminación directa" : "Liga Round-Robin"}
                            </span>
                            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
                              {t.status}
                            </span>
                          </div>
                          <h3 className="text-lg font-extrabold text-white">{t.name}</h3>
                          {t.description && (
                            <p className="text-xs text-slate-400">{t.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-slate-300">
                            {t.participants.length}/{t.maxParticipants}{" "}
                            {lang === "es" ? "plazas" : "slots"}
                          </span>
                          {t.status === "open" && (
                            <button
                              type="button"
                              disabled={joiningId === t.id}
                              onClick={() => handleJoinTournament(t.id)}
                              className="cpp-focus-ring rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer disabled:opacity-60"
                            >
                              {joiningId === t.id
                                ? "…"
                                : lang === "es"
                                  ? "Inscribirme"
                                  : "Join"}
                            </button>
                          )}
                        </div>
                      </div>

                      {t.brackets.length > 0 && (
                        <div className="space-y-2 border-t border-white/10 pt-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                            {lang === "es" ? "Cuadro / Enfrentamientos" : "Bracket / Fixtures"}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {t.brackets.map((slot) => (
                              <div
                                key={slot.slotId}
                                className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-xs space-y-1"
                              >
                                <p className="text-[10px] font-mono text-slate-400">
                                  R{slot.round} · M{slot.order}
                                  {slot.isBye ? " · BYE" : ""}
                                </p>
                                <p className="font-semibold text-white">
                                  {slot.playerAHandle ? `@${slot.playerAHandle}` : "TBD"}{" "}
                                  <span className="text-slate-500">vs</span>{" "}
                                  {slot.playerBHandle ? `@${slot.playerBHandle}` : slot.isBye ? "—" : "TBD"}
                                </p>
                                {slot.winnerHandle && (
                                  <p className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                                    <CheckCircle2 className="h-3 w-3" />@{slot.winnerHandle}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-white/12 bg-slate-950/65 p-6 text-center space-y-3">
                  <Swords className="h-7 w-7 text-amber-300 mx-auto" />
                  <p className="text-sm font-bold text-white">
                    {lang === "es"
                      ? "No hay torneos abiertos en esta temporada todavía"
                      : "No open tournaments in this season yet"}
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {lang === "es"
                      ? "Los torneos oficiales de eliminación directa y liga se convocan desde el panel competitivo y sincronizan resultados con el servidor VR."
                      : "Official single-elimination and round-robin tournaments are published from the competition panel."}
                  </p>
                </div>
              )}

              {externalTournaments.length > 0 && (
                <div className="rounded-2xl border border-cyan-400/20 bg-slate-950/60 p-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    {lang === "es"
                      ? "Torneos en directo en el Servidor Autoritativo v2"
                      : "Live Tournaments on Authoritative Server v2"}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {externalTournaments.map((et) => (
                      <div
                        key={et.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/70 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">{et.name || et.id}</p>
                          <p className="text-slate-400">
                            {et.format || "bracket"} · {et.status || "open"}
                          </p>
                        </div>
                        <span className="rounded bg-cyan-400/15 px-2 py-0.5 font-mono text-cyan-300">
                          {Array.isArray(et.participants) ? et.participants.length : 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: HISTORIAL VERIFICADO E INTEGRIDAD */}
          {tab === "history" && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 space-y-1">
                  <p className="text-xs font-bold text-cyan-300">
                    {lang === "es" ? "Origen verificado" : "Verified Origin"}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    {lang === "es"
                      ? "Solo el servidor autoritativo VR (`GAME_SERVER_SECRET`) o administración pueden registrar resultados."
                      : "Only the authoritative VR server or admins can submit ranked matches."}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 space-y-1">
                  <p className="text-xs font-bold text-amber-300">
                    {lang === "es" ? "Control físico PAL1" : "PAL1 Physics Check"}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    {lang === "es"
                      ? "Partidas con versión no homologada, marcadores ilegales o <15s pasan a cuarentena automática."
                      : "Matches with unauthorized physics, illegal scores, or <15s duration are quarantined."}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 space-y-1">
                  <p className="text-xs font-bold text-emerald-300">
                    {lang === "es" ? "Separación Web / VR" : "Web / VR Isolation"}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    {lang === "es"
                      ? "Los minijuegos web nunca alteran tu Glicko-2 ni el ranking de clubes VR."
                      : "Web minigames never affect your VR Glicko-2 rating or club standings."}
                  </p>
                </div>
              </div>

              {overview && overview.recentMatches.length > 0 ? (
                <div className="space-y-2">
                  {overview.recentMatches.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/75 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-300 shrink-0" />
                        <span className="font-bold text-white">@{m.playerA.handle}</span>
                        <span className="rounded bg-white/10 px-2 py-0.5 font-mono font-extrabold text-amber-300">
                          {m.playerA.score} - {m.playerB.score}
                        </span>
                        <span className="font-bold text-white">@{m.playerB.handle}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                        <span>
                          A: {m.playerA.delta >= 0 ? `+${m.playerA.delta}` : m.playerA.delta}
                        </span>
                        <span>
                          B: {m.playerB.delta >= 0 ? `+${m.playerB.delta}` : m.playerB.delta}
                        </span>
                        <span className="rounded bg-cyan-400/10 px-1.5 py-0.5 text-cyan-300">
                          {m.physicsVersion}
                        </span>
                        <span>{Math.round(m.durationSec)}s</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">
                  {lang === "es"
                    ? "Todavía no se han registrado partidas verificadas en esta temporada."
                    : "No verified matches recorded in this season yet."}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
