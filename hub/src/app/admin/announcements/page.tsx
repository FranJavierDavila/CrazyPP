"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CTA_ACTIONS,
  ANNOUNCEMENT_MEDIA_KINDS,
  CATEGORY_LABELS,
  PRESET_ANNOUNCEMENT_MEDIA,
  type AnnouncementCategory,
  type AnnouncementCtaAction,
  type AnnouncementMediaKind,
  type AnnouncementRecord,
  type AnnouncementSystemSettings,
} from "@/lib/announcement-types";
import {
  ArrowLeft,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";

const EMPTY_FORM = {
  id: "",
  title: "",
  subtitle: "",
  body: "",
  category: "event" as AnnouncementCategory,
  badge: "",
  accentHex: "#35e0ff",
  mediaKind: "image" as AnnouncementMediaKind,
  mediaUrl: "",
  audioUrl: "",
  durationSec: 10,
  ctaLabel: "",
  ctaAction: "none" as AnnouncementCtaAction,
  ctaUrl: "",
  priority: 10,
  active: true,
};

export default function AdminAnnouncementsPage() {
  const [token, setToken] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [settings, setSettings] = useState<AnnouncementSystemSettings>({
    enabled: true,
    initialDelaySec: 12,
    intervalSec: 22,
    defaultDurationSec: 10,
    pauseOnHover: true,
  });
  const [items, setItems] = useState<AnnouncementRecord[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);

  async function fetchAll(activeToken: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/announcements", {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setError("Token de administración inválido.");
        return;
      }
      const data = (await res.json()) as {
        settings?: AnnouncementSystemSettings;
        items?: AnnouncementRecord[];
      };
      if (data.settings) setSettings(data.settings);
      setItems(data.items ?? []);
      setAuthenticated(true);
    } catch {
      setError("Error cargando anuncios holográficos.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogin(e: FormEvent) {
    e.preventDefault();
    fetchAll(token);
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: "update_settings", settings }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "No se pudo guardar la configuración.");
      return;
    }
    setNotice("Temporización global del proyector holográfico actualizada.");
    await fetchAll(token);
  }

  async function handleFileUpload(
    e: ChangeEvent<HTMLInputElement>,
    targetField: "mediaUrl" | "audioUrl"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/announcements/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = (await res.json()) as {
        url?: string;
        mediaKind?: AnnouncementMediaKind;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Error subiendo archivo.");
        return;
      }
      if (targetField === "mediaUrl") {
        setForm((prev) => ({
          ...prev,
          mediaKind: data.mediaKind ?? prev.mediaKind,
          mediaUrl: data.url!,
        }));
      } else {
        setForm((prev) => ({ ...prev, audioUrl: data.url! }));
      }
      setNotice(`Recurso subido correctamente (${data.url}).`);
    } catch {
      setError("Error de red al subir el archivo.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmitAnnouncement(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const payload = {
      title: form.title,
      subtitle: form.subtitle,
      body: form.body,
      category: form.category,
      badge: form.badge,
      accentHex: form.accentHex,
      mediaKind: form.mediaKind,
      mediaUrl: form.mediaUrl,
      audioUrl: form.audioUrl,
      durationSec: Number(form.durationSec) || 10,
      ctaLabel: form.ctaLabel,
      ctaAction: form.ctaAction,
      ctaUrl: form.ctaUrl,
      priority: Number(form.priority) || 10,
      active: form.active,
    };

    const isEditing = Boolean(form.id);
    const res = await fetch("/api/admin/announcements", {
      method: isEditing ? "PATCH" : "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(
        isEditing ? { id: form.id, patch: payload } : payload
      ),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "No se pudo guardar el anuncio.");
      return;
    }

    setNotice(isEditing ? "Anuncio actualizado." : "Anuncio holográfico creado.");
    setForm(EMPTY_FORM);
    await fetchAll(token);
  }

  function startEdit(item: AnnouncementRecord) {
    setForm({
      id: item.id,
      title: item.title,
      subtitle: item.subtitle ?? "",
      body: item.body,
      category: item.category,
      badge: item.badge ?? "",
      accentHex: item.accentHex,
      mediaKind: item.mediaKind,
      mediaUrl: item.mediaUrl ?? "",
      audioUrl: item.audioUrl ?? "",
      durationSec: item.durationSec,
      ctaLabel: item.ctaLabel ?? "",
      ctaAction: item.ctaAction,
      ctaUrl: item.ctaUrl ?? "",
      priority: item.priority,
      active: item.active,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleActive(item: AnnouncementRecord) {
    const res = await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id: item.id, patch: { active: !item.active } }),
    });
    if (res.ok) await fetchAll(token);
  }

  async function deleteItem(id: string) {
    const res = await fetch(`/api/admin/announcements?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setNotice("Anuncio eliminado.");
      if (form.id === id) setForm(EMPTY_FORM);
      await fetchAll(token);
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
            <Link href="/admin/competitions" className="text-amber-300 hover:text-amber-200">
              Admin Competiciones →
            </Link>
            <Link href="/admin/telemetry" className="font-semibold text-emerald-300 hover:text-emerald-200">
              Admin Telemetría →
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            Administración · Anuncios Holográficos de Máquina
          </h1>
        </div>

        {authenticated && (
          <button
            type="button"
            onClick={() => fetchAll(token)}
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

          {/* Configuración global del proyector */}
          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-cyan-400/25 bg-slate-950/75 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-cyan-300">
                <Radio className="h-4 w-4" />
                Temporización del Proyector Holográfico
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, enabled: e.target.checked }))
                  }
                />
                Rotación automática activa
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-4 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Espera inicial (seg)</span>
                <input
                  type="number"
                  min={4}
                  max={120}
                  value={settings.initialDelaySec}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      initialDelaySec: Number(e.target.value) || 12,
                    }))
                  }
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Intervalo entre anuncios (seg)</span>
                <input
                  type="number"
                  min={6}
                  max={300}
                  value={settings.intervalSec}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      intervalSec: Number(e.target.value) || 22,
                    }))
                  }
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Duración por defecto (seg)</span>
                <input
                  type="number"
                  min={4}
                  max={60}
                  value={settings.defaultDurationSec}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      defaultDurationSec: Number(e.target.value) || 10,
                    }))
                  }
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="flex items-end pb-2 gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.pauseOnHover}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, pauseOnHover: e.target.checked }))
                  }
                />
                Pausar al pasar cursor
              </label>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Guardar temporización
            </button>
          </form>

          {/* Editor de creación / edición de anuncio */}
          <form
            onSubmit={handleSubmitAnnouncement}
            className="rounded-2xl border border-white/12 bg-slate-950/75 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-amber-300">
                <Plus className="h-4 w-4" />
                {form.id ? "Editar anuncio holográfico" : "Nuevo anuncio holográfico"}
              </h2>
              {form.id && (
                <button
                  type="button"
                  onClick={() => setForm(EMPTY_FORM)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Título *</span>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Ej. Nuevo Rival IA · Kinetix"
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Subtítulo</span>
                <input
                  value={form.subtitle}
                  onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                  placeholder="Breve reclamo destacado"
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="text-slate-400">Texto del anuncio *</span>
                <textarea
                  required
                  rows={3}
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  placeholder="Descripción clara para mostrar dentro del panel holográfico…"
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Categoría</span>
                <select
                  value={form.category}
                  onChange={(e) => {
                    const cat = e.target.value as AnnouncementCategory;
                    setForm((f) => ({
                      ...f,
                      category: cat,
                      accentHex: CATEGORY_LABELS[cat].accent,
                    }));
                  }}
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                >
                  {ANNOUNCEMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c].es}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-400">Etiqueta</span>
                  <input
                    value={form.badge}
                    onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}
                    placeholder="NUEVO"
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">Duración (s)</span>
                  <input
                    type="number"
                    min={4}
                    max={60}
                    value={form.durationSec}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        durationSec: Number(e.target.value) || 10,
                      }))
                    }
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">Color</span>
                  <input
                    type="color"
                    value={form.accentHex}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, accentHex: e.target.value }))
                    }
                    className="h-9 w-full rounded-xl border border-white/15 bg-slate-900 p-1 cursor-pointer"
                  />
                </label>
              </div>

              {/* Multimedia principal + subida directa */}
              <div className="sm:col-span-2 rounded-xl border border-white/10 bg-slate-900/60 p-3.5 space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="space-y-1">
                    <span className="text-slate-400">Tipo de recurso principal</span>
                    <select
                      value={form.mediaKind}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          mediaKind: e.target.value as AnnouncementMediaKind,
                        }))
                      }
                      className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-white"
                    >
                      {ANNOUNCEMENT_MEDIA_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sm:col-span-2 space-y-1">
                    <span className="text-slate-400">URL del recurso (imagen, vídeo o audio)</span>
                    <div className="flex gap-2">
                      <input
                        value={form.mediaUrl}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, mediaUrl: e.target.value }))
                        }
                        placeholder="/assets/... o sube un archivo →"
                        className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-white"
                      />
                      <label className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 font-bold text-cyan-200 hover:bg-white/20 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        {uploading ? "…" : "Subir"}
                        <input
                          type="file"
                          accept="image/*,video/mp4,video/webm,audio/*"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, "mediaUrl")}
                        />
                      </label>
                    </div>
                  </label>
                </div>

                {/* Presets de activos reales */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">Activos locales:</span>
                  {PRESET_ANNOUNCEMENT_MEDIA.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          mediaKind: p.mediaKind,
                          mediaUrl: p.url,
                        }))
                      }
                      className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-400/60 hover:text-white cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Audio complementario opcional */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                  <input
                    value={form.audioUrl}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, audioUrl: e.target.value }))
                    }
                    placeholder="Audio complementario opcional (MP3/OGG/WAV)"
                    className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-white"
                  />
                  <label className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 font-semibold text-amber-200 hover:bg-white/20 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Subir audio
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, "audioUrl")}
                    />
                  </label>
                </div>
              </div>

              {/* CTA */}
              <label className="space-y-1">
                <span className="text-slate-400">Acción del botón (CTA)</span>
                <select
                  value={form.ctaAction}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      ctaAction: e.target.value as AnnouncementCtaAction,
                    }))
                  }
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                >
                  {ANNOUNCEMENT_CTA_ACTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Texto del botón CTA</span>
                <input
                  value={form.ctaLabel}
                  onChange={(e) => setForm((f) => ({ ...f, ctaLabel: e.target.value }))}
                  placeholder="Ej. Ver Competiciones"
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              {form.ctaAction === "url" && (
                <label className="sm:col-span-2 space-y-1">
                  <span className="text-slate-400">URL externa destino</span>
                  <input
                    value={form.ctaUrl}
                    onChange={(e) => setForm((f) => ({ ...f, ctaUrl: e.target.value }))}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-white"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                  />
                  Activo en rotación
                </label>
                <label className="inline-flex items-center gap-2 text-slate-300">
                  Prioridad:
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, priority: Number(e.target.value) || 10 }))
                    }
                    className="w-16 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-white"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                {form.id ? "Guardar cambios" : "Publicar anuncio"}
              </button>
            </div>
          </form>

          {/* Listado de anuncios configurados */}
          <section className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Anuncios configurados ({items.length})
            </h2>
            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/75 p-4 text-xs"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                        style={{
                          backgroundColor: `${item.accentHex}24`,
                          color: item.accentHex,
                        }}
                      >
                        {item.badge || CATEGORY_LABELS[item.category].es}
                      </span>
                      <span className="font-mono text-slate-400">
                        #{item.priority} · {item.durationSec}s · {item.mediaKind}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          item.active
                            ? "bg-emerald-400/15 text-emerald-300"
                            : "bg-slate-700/60 text-slate-400"
                        }`}
                      >
                        {item.active ? "ACTIVO" : "PAUSADO"}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white">{item.title}</p>
                    <p className="text-slate-400 line-clamp-1">{item.body}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleActive(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
                    >
                      {item.active ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      {item.active ? "Pausar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-400/15 px-2.5 py-1.5 text-cyan-200 hover:bg-cyan-400/25 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Borrar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
