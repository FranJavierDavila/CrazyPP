"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { HubLang } from "@/config/panels";
import {
  CLUB_HALL_THEMES,
  type ClubHallTheme,
  type ClubSummary,
  type ClubVisibility,
} from "@/lib/club-types";
import { ClubRoomView } from "./ClubRoomView";
import { KeyRound, Plus, Search, Users } from "lucide-react";

interface ClubSectionProps {
  lang: HubLang;
  authenticated: boolean;
  onRequireAuth: () => void;
}

export function ClubSection({
  lang,
  authenticated,
  onRequireAuth,
}: ClubSectionProps) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [myClubs, setMyClubs] = useState<ClubSummary[]>([]);
  const [discoverClubs, setDiscoverClubs] = useState<ClubSummary[]>([]);
  const [query, setQuery] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Campos de creación de club
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [motto, setMotto] = useState("Efecto real, comunidad real");
  const [visibility, setVisibility] = useState<ClubVisibility>("public");
  const [hallTheme, setHallTheme] = useState<ClubHallTheme>("arena");
  const [primaryColor, setPrimaryColor] = useState("#0e3b70");
  const [accentColor, setAccentColor] = useState("#ffd257");

  const fetchClubs = useCallback(async (q = query) => {
    const res = await fetch(`/api/clubs?q=${encodeURIComponent(q)}`);
    if (!res.ok) return;
    const data = (await res.json()) as {
      myClubs?: ClubSummary[];
      discoverClubs?: ClubSummary[];
    };
    setMyClubs(data.myClubs ?? []);
    setDiscoverClubs(data.discoverClubs ?? []);
  }, [query]);

  useEffect(() => {
    fetchClubs("");
  }, [fetchClubs, authenticated]);

  async function handleCreateClub(e: FormEvent) {
    e.preventDefault();
    if (!authenticated) {
      onRequireAuth();
      return;
    }
    setError(null);
    const res = await fetch("/api/clubs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        tag: tag.toUpperCase(),
        motto,
        visibility,
        hallTheme,
        primaryColor,
        accentColor,
      }),
    });
    const data = (await res.json()) as { club?: { slug: string }; error?: string };
    if (!res.ok || !data.club) {
      setError(data.error || "No se pudo crear el club.");
      return;
    }
    setShowCreate(false);
    setName("");
    setTag("");
    fetchClubs("");
    setSelectedSlug(data.club.slug);
  }

  async function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    if (!authenticated) {
      onRequireAuth();
      return;
    }
    setError(null);
    const res = await fetch("/api/clubs/_invite/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode: inviteCode.trim().toUpperCase() }),
    });
    const data = (await res.json()) as {
      clubSlug?: string;
      pendingApproval?: boolean;
      error?: string;
    };
    if (!res.ok) {
      setError(data.error || "Código de invitación inválido.");
      return;
    }
    setInviteCode("");
    if (data.clubSlug) {
      setSelectedSlug(data.clubSlug);
    }
  }

  if (selectedSlug) {
    return (
      <ClubRoomView
        slug={selectedSlug}
        lang={lang}
        authenticated={authenticated}
        onRequireAuth={onRequireAuth}
        onBack={() => {
          setSelectedSlug(null);
          fetchClubs();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-white">
            {lang === "es" ? "Clubes CrazyPP · Salas 3D y Chat VR/Web" : "CrazyPP Clubs · 3D Rooms & VR/Web Chat"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            {lang === "es"
              ? "Crea tu club, personaliza su sala 3D y conversa en tiempo real con jugadores desde Meta Quest o navegador."
              : "Create your club, customize its 3D room and chat in real time across Meta Quest and web."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!authenticated) onRequireAuth();
            else setShowCreate((v) => !v);
          }}
          className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {lang === "es" ? "Crear nuevo club" : "Create Club"}
        </button>
      </div>

      {/* Buscador + Unirse por código */}
      <div className="grid gap-3 md:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchClubs(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === "es" ? "Buscar clubes públicos…" : "Search public clubs…"}
              className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 pl-9 pr-3 py-2 text-xs sm:text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-bold text-white hover:border-cyan-400 cursor-pointer"
          >
            Buscar
          </button>
        </form>

        <form onSubmit={handleJoinByCode} className="flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-300" />
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="Código invitación (CLB-XXXXXX)"
              className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 pl-9 pr-3 py-2 text-xs sm:text-sm font-mono uppercase text-cyan-200"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-cyan-400 px-3.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            Entrar
          </button>
        </form>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Formulario de creación de club */}
      {showCreate && (
        <form
          onSubmit={handleCreateClub}
          className="rounded-2xl border border-amber-400/35 bg-slate-900/85 p-5 space-y-4"
        >
          <h3 className="text-sm font-extrabold text-amber-300">
            Fundar un nuevo club CrazyPP
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-300 mb-1">Nombre del club *</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Spin Masters Madrid"
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Tag (2–5) *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={5}
                value={tag}
                onChange={(e) => setTag(e.target.value.toUpperCase())}
                placeholder="SPIN"
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm font-mono uppercase text-amber-300"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Lema</label>
              <input
                type="text"
                maxLength={90}
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Visibilidad</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as ClubVisibility)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="public">Público (visible y abierto)</option>
                <option value="private">Privado (requiere aprobación/invitación)</option>
                <option value="closed">Cerrado (solo invitación)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Tema Sala 3D</label>
              <select
                value={hallTheme}
                onChange={(e) => setHallTheme(e.target.value as ClubHallTheme)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {CLUB_HALL_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              Color mesa
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-7 w-10 rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              Color LED
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-7 w-10 rounded cursor-pointer"
              />
            </label>
            <button
              type="submit"
              className="ml-auto rounded-xl bg-emerald-400 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              Crear y abrir Sala 3D
            </button>
          </div>
        </form>
      )}

      {/* Mis Clubes */}
      {myClubs.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Mis clubes ({myClubs.length})
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {myClubs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedSlug(c.slug)}
                className="cpp-focus-ring flex items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-slate-900/75 p-4 text-left hover:border-amber-400 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl border-2 text-xs font-extrabold text-white"
                    style={{ backgroundColor: c.primaryColor, borderColor: c.accentColor }}
                  >
                    {c.tag}
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-white">{c.name}</p>
                    <p className="text-xs text-slate-400">
                      {c.memberCount} miembros · {c.onlineCount} conectados · Rol: {c.viewerRole}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-300">Entrar →</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Directorio de Clubes Públicos */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Clubes públicos ({discoverClubs.length})
        </h3>
        {discoverClubs.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-6 text-center space-y-2">
            <Users className="mx-auto h-7 w-7 text-slate-500" />
            <p className="text-sm font-bold text-slate-200">
              Todavía no hay clubes públicos creados
            </p>
            <p className="text-xs text-slate-400">
              Sé el primero en fundar un club CrazyPP y estrenar tu Sala 3D personalizable.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {discoverClubs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedSlug(c.slug)}
                className="cpp-focus-ring flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-slate-900/65 p-4 text-left hover:border-cyan-400 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl border-2 text-xs font-extrabold text-white"
                    style={{ backgroundColor: c.primaryColor, borderColor: c.accentColor }}
                  >
                    {c.tag}
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-white">{c.name}</p>
                    <p className="text-xs text-slate-400 line-clamp-1">{c.motto}</p>
                    <p className="text-[11px] text-cyan-300 mt-0.5">
                      {c.memberCount} miembros · {c.onlineCount} en línea
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-cyan-300">Visitar →</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
