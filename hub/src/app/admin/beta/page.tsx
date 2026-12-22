"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { BetaApplication, BetaStatus } from "@/lib/beta-store";
import type { ContactMessageRecord, ContactStatus } from "@/lib/contact-store";
import { Lock, Download, RefreshCw, ArrowLeft, Mail } from "lucide-react";

const STATUS_OPTIONS: BetaStatus[] = ["pending", "invited", "active", "rejected"];
const CONTACT_STATUS_OPTIONS: ContactStatus[] = ["new", "replied", "archived"];

export default function AdminBetaPage() {
  const [token, setToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<BetaApplication[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<string>("");
  const [contactItems, setContactItems] = useState<ContactMessageRecord[]>([]);
  const [contactSummary, setContactSummary] = useState<Record<string, number>>({});
  const [notifyEmail, setNotifyEmail] = useState("crazypp2026@gmail.com");
  const [smtpConfigured, setSmtpConfigured] = useState(false);

  async function fetchList(activeToken: string, statusFilter = filter) {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const [res, contactRes] = await Promise.all([
        fetch(`/api/admin/beta${qs}`, {
          headers: { Authorization: `Bearer ${activeToken}` },
        }),
        fetch("/api/admin/contact", {
          headers: { Authorization: `Bearer ${activeToken}` },
        }),
      ]);
      if (res.status === 401) {
        setAuthenticated(false);
        setError("Token de administración inválido o no autorizado.");
        return;
      }
      const data = (await res.json()) as {
        items?: BetaApplication[];
        summary?: Record<string, number>;
      };
      setItems(data.items ?? []);
      setSummary(data.summary ?? {});

      if (contactRes.ok) {
        const cData = (await contactRes.json()) as {
          items?: ContactMessageRecord[];
          summary?: Record<string, number>;
          notifyEmail?: string;
          smtpConfigured?: boolean;
        };
        setContactItems(cData.items ?? []);
        setContactSummary(cData.summary ?? {});
        if (cData.notifyEmail) setNotifyEmail(cData.notifyEmail);
        setSmtpConfigured(Boolean(cData.smtpConfigured));
      }

      setAuthenticated(true);
    } catch {
      setError("Error de red consultando solicitudes beta.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogin(e: FormEvent) {
    e.preventDefault();
    fetchList(token, filter);
  }

  async function handleStatusChange(id: string, status: BetaStatus) {
    const res = await fetch("/api/admin/beta", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      fetchList(token, filter);
    }
  }

  async function handleContactStatusChange(id: string, status: ContactStatus) {
    const res = await fetch("/api/admin/contact", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      fetchList(token, filter);
    }
  }

  async function handleDownloadCsv() {
    const res = await fetch("/api/admin/beta?format=csv", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "crazypp-beta-applications.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen px-4 py-10 sm:px-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-4 text-xs mb-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a CrazyPP Hub
            </Link>
            <Link href="/admin/users" className="font-semibold text-amber-300 hover:text-amber-200">
              Admin Usuarios →
            </Link>
            <Link href="/admin/clubs" className="font-semibold text-amber-300 hover:text-amber-200">
              Admin Clubes →
            </Link>
            <Link
              href="/admin/competitions"
              className="font-semibold text-amber-300 hover:text-amber-200"
            >
              Admin Competiciones →
            </Link>
            <Link
              href="/admin/announcements"
              className="font-semibold text-cyan-300 hover:text-cyan-200"
            >
              Admin Anuncios →
            </Link>
            <Link
              href="/admin/telemetry"
              className="font-semibold text-emerald-300 hover:text-emerald-200"
            >
              Admin Telemetría →
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            Administración · Solicitudes Beta y Buzón de Contacto
          </h1>
        </div>

        {authenticated && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchList(token, filter)}
              className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          </div>
        )}
      </div>

      {!authenticated ? (
        <form
          onSubmit={handleLogin}
          className="cpp-glass max-w-md rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <Lock className="h-4 w-4" />
            Área restringida (HUB_ADMIN_TOKEN)
          </div>
          <p className="text-xs text-slate-300">
            Introduce el token de administrador configurado en la variable de entorno{" "}
            <code className="text-cyan-300">HUB_ADMIN_TOKEN</code>.
          </p>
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
            {loading ? "Verificando…" : "Acceder al panel"}
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-cyan-100">
              <Mail className="h-4 w-4 text-cyan-300" />
              <span>
                Correo oficial de notificaciones:{" "}
                <strong className="font-mono text-white">{notifyEmail}</strong>
              </span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-bold ${
                smtpConfigured
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/35"
                  : "bg-amber-500/20 text-amber-200 border border-amber-400/35"
              }`}
            >
              {smtpConfigured
                ? "SMTP activo (envío automático a Gmail)"
                : "Solo buzón local (configura SMTP_* en hub.env para reenvío por email)"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(["total", ...STATUS_OPTIONS] as const).map((k) => (
              <div
                key={k}
                className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center"
              >
                <p className="text-[11px] uppercase tracking-wider text-slate-400">{k}</p>
                <p className="text-2xl font-extrabold text-white">{summary[k] ?? 0}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Filtrar estado:</span>
            {["", ...STATUS_OPTIONS].map((st) => (
              <button
                key={st || "all"}
                type="button"
                onClick={() => {
                  setFilter(st);
                  fetchList(token, st);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  filter === st
                    ? "bg-amber-400 text-slate-950"
                    : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {st || "Todos"}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/75">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 bg-slate-900/80 text-slate-300">
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Alias</th>
                  <th className="px-4 py-3">Dispositivo</th>
                  <th className="px-4 py-3">Interés</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-200">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No hay solicitudes beta registradas todavía.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="hover:bg-white/5">
                      <td className="px-4 py-3 font-medium text-white">{item.email}</td>
                      <td className="px-4 py-3">{item.alias || "—"}</td>
                      <td className="px-4 py-3">
                        {item.hasVrHeadset ? item.deviceModel || "VR" : "Sin visor"}
                      </td>
                      <td className="px-4 py-3">{item.interest}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {new Date(item.createdAt).toLocaleString("es-ES")}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Estado de ${item.email}`}
                          value={item.status}
                          onChange={(e) =>
                            handleStatusChange(item.id, e.target.value as BetaStatus)
                          }
                          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-xs text-white"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Buzón de Contacto */}
          <section className="space-y-3 pt-4 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Mail className="h-4 w-4 text-cyan-300" />
                Buzón de Contacto ({contactSummary.total ?? contactItems.length})
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span className="rounded-lg bg-amber-400/15 border border-amber-400/30 px-2.5 py-1 text-amber-200 font-semibold">
                  Nuevos: {contactSummary.new ?? 0}
                </span>
                <span className="rounded-lg bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-1 text-emerald-200 font-semibold">
                  Respondidos: {contactSummary.replied ?? 0}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/75">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-white/10 bg-slate-900/80 text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Remitente</th>
                    <th className="px-4 py-3">Categoría / Asunto</th>
                    <th className="px-4 py-3">Mensaje</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {contactItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No hay mensajes de contacto registrados todavía.
                      </td>
                    </tr>
                  ) : (
                    contactItems.map((msg) => (
                      <tr key={msg.id} className="hover:bg-white/5 align-top">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-white">{msg.name}</p>
                          <a
                            href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`}
                            className="text-xs text-cyan-300 hover:underline"
                          >
                            {msg.email}
                          </a>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-cyan-200 mr-1.5">
                            {msg.category}
                          </span>
                          <p className="font-semibold text-white mt-1">{msg.subject}</p>
                        </td>
                        <td className="px-4 py-3 max-w-md whitespace-pre-wrap text-xs text-slate-300">
                          {msg.message}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                          {new Date(msg.createdAt).toLocaleString("es-ES")}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Estado mensaje de ${msg.email}`}
                            value={msg.status}
                            onChange={(e) =>
                              handleContactStatusChange(msg.id, e.target.value as ContactStatus)
                            }
                            className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-xs text-white"
                          >
                            {CONTACT_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
