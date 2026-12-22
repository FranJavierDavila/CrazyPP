"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Lock, ArrowLeft, RefreshCw, ShieldBan, ShieldCheck } from "lucide-react";

interface AdminUserRow {
  id: string;
  email: string;
  handle: string;
  displayName: string;
  status: "active" | "suspended" | "deleted";
  role: string;
  linkedProfilesCount: number;
  coinsBalance: number;
  createdAt: string;
}

interface AuditRow {
  id: string;
  action: string;
  actorAccountId?: string;
  targetId?: string;
  createdAt: string;
}

export default function AdminUsersPage() {
  const [token, setToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});

  async function fetchUsers(activeToken: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setError("Token de administración inválido.");
        return;
      }
      const data = (await res.json()) as {
        summary?: Record<string, number>;
        users?: AdminUserRow[];
        recentAudit?: AuditRow[];
      };
      setSummary(data.summary ?? {});
      setUsers(data.users ?? []);
      setAudit(data.recentAudit ?? []);
      setAuthenticated(true);
    } catch {
      setError("Error consultando usuarios.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogin(e: FormEvent) {
    e.preventDefault();
    fetchUsers(token);
  }

  async function toggleStatus(user: AdminUserRow) {
    const nextStatus = user.status === "active" ? "suspended" : "active";
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ accountId: user.id, status: nextStatus }),
    });
    if (res.ok) fetchUsers(token);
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
            <Link href="/admin/clubs" className="text-amber-300 hover:text-amber-200">
              Admin Clubes →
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
            Administración · Cuentas y Perfiles VR
          </h1>
        </div>

        {authenticated && (
          <button
            type="button"
            onClick={() => fetchUsers(token)}
            className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400 cursor-pointer"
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
            className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white"
          />
          {error && <p className="text-xs text-rose-300">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="cpp-focus-ring w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            {loading ? "Verificando…" : "Acceder"}
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["Cuentas totales", summary.total ?? 0],
              ["Activas", summary.active ?? 0],
              ["Suspendidas", summary.suspended ?? 0],
              ["Perfiles VR vinculados", summary.linkedProfiles ?? 0],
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

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/75">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 bg-slate-900/80 text-slate-300">
                <tr>
                  <th className="px-4 py-3">Jugador</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Perfiles VR</th>
                  <th className="px-4 py-3">Monedas</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-200">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Sin cuentas registradas todavía.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-white/5">
                      <td className="px-4 py-3">
                        <p className="font-bold text-white">{u.displayName}</p>
                        <p className="text-xs text-cyan-300">@{u.handle}</p>
                      </td>
                      <td className="px-4 py-3">{u.email}</td>
                      <td className="px-4 py-3 font-bold">{u.linkedProfilesCount}</td>
                      <td className="px-4 py-3 font-bold text-amber-300">{u.coinsBalance}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                            u.status === "active"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleStatus(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-xs font-semibold hover:border-amber-400 cursor-pointer"
                        >
                          {u.status === "active" ? (
                            <>
                              <ShieldBan className="h-3.5 w-3.5 text-rose-300" />
                              Suspender
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                              Reactivar
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Registro de auditoría reciente (operaciones sensibles)
            </h2>
            <div className="max-h-56 overflow-y-auto space-y-1 text-xs font-mono">
              {audit.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded bg-slate-900/60 px-3 py-1.5 text-slate-300"
                >
                  <span className="text-cyan-300">{a.action}</span>
                  <span className="text-slate-500">
                    {new Date(a.createdAt).toLocaleString("es-ES")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
