"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { ClubRecord, ModerationReportRecord } from "@/lib/club-types";
import { ArrowLeft, CheckCircle2, Lock, RefreshCw, XCircle } from "lucide-react";

export default function AdminClubsPage() {
  const [token, setToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [clubs, setClubs] = useState<Array<ClubRecord & { memberCount: number }>>([]);
  const [reports, setReports] = useState<ModerationReportRecord[]>([]);

  async function fetchData(activeToken: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/clubs", {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setError("Token de administración inválido.");
        return;
      }
      const data = (await res.json()) as {
        summary?: Record<string, number>;
        clubs?: Array<ClubRecord & { memberCount: number }>;
        reports?: ModerationReportRecord[];
      };
      setSummary(data.summary ?? {});
      setClubs(data.clubs ?? []);
      setReports(data.reports ?? []);
      setAuthenticated(true);
    } catch {
      setError("Error cargando clubes y reportes.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogin(e: FormEvent) {
    e.preventDefault();
    fetchData(token);
  }

  async function resolveReport(reportId: string, status: "resolved" | "dismissed") {
    const res = await fetch("/api/admin/clubs", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reportId, status }),
    });
    if (res.ok) fetchData(token);
  }

  return (
    <main className="min-h-screen px-4 py-10 sm:px-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-4 text-xs mb-2">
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
            <Link href="/admin/competitions" className="text-amber-300 hover:text-amber-200">
              Admin Competiciones →
            </Link>
            <Link href="/admin/announcements" className="text-cyan-300 hover:text-cyan-200">
              Admin Anuncios →
            </Link>
            <Link href="/admin/telemetry" className="font-semibold text-emerald-300 hover:text-emerald-200">
              Admin Telemetría →
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            Administración · Clubes y Moderación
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
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Clubes creados", summary.clubs ?? 0],
              ["Membresías totales", summary.memberships ?? 0],
              ["Reportes abiertos", summary.openReports ?? 0],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center"
              >
                <p className="text-[11px] uppercase text-slate-400">{label}</p>
                <p className="text-2xl font-extrabold text-white">{val}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Reportes de moderación de chat
            </h2>
            {reports.length === 0 ? (
              <p className="text-xs text-slate-400">No hay reportes registrados.</p>
            ) : (
              <div className="space-y-2">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/75 p-3.5 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-white">
                        {rep.clubName} · Reportado por @{rep.reporterHandle}
                      </p>
                      <p className="text-slate-300">&ldquo;{rep.messageExcerpt}&rdquo;</p>
                      <p className="text-slate-400">
                        Motivo: {rep.reason} · Estado: {rep.status}
                      </p>
                    </div>
                    {rep.status === "open" && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => resolveReport(rep.id, "resolved")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 font-bold text-slate-950 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolver
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveReport(rep.id, "dismissed")}
                          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-slate-200 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Descartar
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Clubes registrados
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/75">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-white/10 bg-slate-900/80 text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Club</th>
                    <th className="px-4 py-3">Tag</th>
                    <th className="px-4 py-3">División</th>
                    <th className="px-4 py-3">Visibilidad</th>
                    <th className="px-4 py-3">Miembros</th>
                    <th className="px-4 py-3">Sala 3D</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {clubs.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-bold text-white">
                        <Link href={`/clubs/${c.slug}`} className="hover:text-cyan-300">
                          {c.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-amber-300">{c.tag}</td>
                      <td className="px-4 py-3">División {c.division ?? 5}</td>
                      <td className="px-4 py-3">{c.visibility}</td>
                      <td className="px-4 py-3">{c.memberCount}/{c.maxMembers ?? 10}</td>
                      <td className="px-4 py-3">{c.hallTheme}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
