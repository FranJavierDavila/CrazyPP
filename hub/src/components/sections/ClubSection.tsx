"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { HubLang } from "@/config/panels";
import {
  CLUB_HALL_THEMES,
  CLUB_INSIGNIA_IDS,
  CLUB_LANGUAGES,
  getClubDivisionMeta,
  getClubLanguageLabel,
  type ClubHallTheme,
  type ClubInsigniaId,
  type ClubRole,
  type ClubSummary,
  type ClubVisibility,
} from "@/lib/club-types";
import { ClubEmblem } from "@/components/ClubEmblem";
import { ClubRoomView } from "./ClubRoomView";
import { Globe, KeyRound, Plus, Search, Shield, Trophy, Users } from "lucide-react";

interface ClubSectionProps {
  lang: HubLang;
  authenticated: boolean;
  onRequireAuth: () => void;
}

function formatRoleLabel(role: ClubRole | undefined, lang: HubLang): string {
  if (role === "owner" || role === "captain") {
    return lang === "es" ? "Capitán" : "Captain";
  }
  if (role === "recruiter") {
    return lang === "es" ? "Reclutador" : "Recruiter";
  }
  return lang === "es" ? "Miembro" : "Member";
}

function ClubCard({
  club,
  lang,
  onSelect,
  accent,
}: {
  club: ClubSummary;
  lang: HubLang;
  onSelect: () => void;
  accent: "amber" | "cyan";
}) {
  const divMeta = getClubDivisionMeta(club.division);
  const langLabel = club.language ? getClubLanguageLabel(club.language, lang) : "";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`cpp-focus-ring flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
        accent === "amber"
          ? "border-amber-400/30 bg-slate-900/75 hover:border-amber-400"
          : "border-white/12 bg-slate-900/65 hover:border-cyan-400"
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <ClubEmblem
          crestIcon={club.crestIcon}
          division={club.division}
          size="md"
          alt={club.name}
        />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-extrabold text-white truncate">{club.name}</p>
            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
              [{club.tag}]
            </span>
          </div>
          {club.motto && (
            <p className="text-xs text-slate-400 line-clamp-1">{club.motto}</p>
          )}
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 border"
              style={{
                borderColor: `${divMeta.accentHex}66`,
                backgroundColor: `${divMeta.accentHex}22`,
                color: divMeta.accentHex,
              }}
            >
              {lang === "es" ? divMeta.labelEs : divMeta.labelEn}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-amber-200 font-mono">
              <Trophy className="h-2.5 w-2.5" />#{club.ranking}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 text-cyan-200">
              <Users className="h-2.5 w-2.5" />
              {club.memberCount}/{club.maxMembers}{" "}
              {lang === "es" ? "jug." : "pl."}
            </span>
            {langLabel && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-slate-200">
                <Globe className="h-2.5 w-2.5" />
                {langLabel}
              </span>
            )}
            {club.minLevel > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
                <Shield className="h-2.5 w-2.5" />
                {lang === "es" ? `Nv. mín. ${club.minLevel}` : `Min Lv. ${club.minLevel}`}
              </span>
            )}
          </div>
          {club.viewerRole && (
            <p className="text-[10px] text-amber-300/90">
              {club.onlineCount} {lang === "es" ? "conectados" : "online"} ·{" "}
              {lang === "es" ? "Rango" : "Rank"}: {formatRoleLabel(club.viewerRole, lang)}
            </p>
          )}
        </div>
      </div>
      <span
        className={`shrink-0 text-xs font-bold ${
          accent === "amber" ? "text-amber-300" : "text-cyan-300"
        }`}
      >
        {accent === "amber"
          ? lang === "es"
            ? "Entrar →"
            : "Enter →"
          : lang === "es"
            ? "Visitar →"
            : "Visit →"}
      </span>
    </button>
  );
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
  const [language, setLanguage] = useState("");
  const [minLevel, setMinLevel] = useState(0);
  const [hallTheme, setHallTheme] = useState<ClubHallTheme>("club_classic");
  const [crestIcon, setCrestIcon] = useState<ClubInsigniaId>("club1");

  const fetchClubs = useCallback(
    async (q = query) => {
      const res = await fetch(`/api/clubs?q=${encodeURIComponent(q)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        myClubs?: ClubSummary[];
        discoverClubs?: ClubSummary[];
      };
      setMyClubs(data.myClubs ?? []);
      setDiscoverClubs(data.discoverClubs ?? []);
    },
    [query]
  );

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
        language,
        minLevel: Number(minLevel) || 0,
        hallTheme,
        crestIcon,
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
    setMinLevel(0);
    setLanguage("");
    setCrestIcon("club1");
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
            {lang === "es"
              ? "Clubes CrazyPP · Salas 3D y Ligas"
              : "CrazyPP Clubs · 3D Rooms & Leagues"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            {lang === "es"
              ? "Crea tu club, elige su insignia oficial, establece normas de admisión y compite desde División 5 hasta División 1."
              : "Create your club, pick its official insignia, set admission rules and climb from Division 5 to Division 1."}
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
              placeholder={
                lang === "es"
                  ? "Buscar clubes por nombre, tag o idioma…"
                  : "Search clubs by name, tag or language…"
              }
              className="cpp-focus-ring w-full rounded-xl border border-white/15 bg-slate-900 pl-9 pr-3 py-2 text-xs sm:text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-bold text-white hover:border-cyan-400 cursor-pointer"
          >
            {lang === "es" ? "Buscar" : "Search"}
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
            {lang === "es" ? "Entrar" : "Join"}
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
          className="rounded-2xl border border-amber-400/35 bg-slate-900/85 p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-amber-300">
                {lang === "es"
                  ? "Fundar un nuevo club CrazyPP"
                  : "Found a new CrazyPP Club"}
              </h3>
              <p className="text-[11px] text-slate-400">
                {lang === "es"
                  ? "Asumirás el rango de Capitán y tu club comenzará en División 5 (hasta 10 jugadores)."
                  : "You will start as Captain and your club begins in Division 5 (up to 10 players)."}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-300 mb-1">
                {lang === "es" ? "Nombre del club *" : "Club name *"}
              </label>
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
              <p className="mt-1 text-[10px] leading-snug text-slate-400">
                {lang === "es"
                  ? "Siglas cortas del club que aparecen como [TAG] junto al nombre de sus miembros en rankings y partidas."
                  : "Short club acronym displayed as [TAG] next to members' names in rankings and matches."}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === "es" ? "Lema del club" : "Club motto"}
              </label>
              <input
                type="text"
                maxLength={90}
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === "es" ? "Visibilidad" : "Visibility"}
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as ClubVisibility)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="public">
                  {lang === "es"
                    ? "Pública (por defecto, visible en listado)"
                    : "Public (default, visible in directory)"}
                </option>
                <option value="private">
                  {lang === "es"
                    ? "Privada (requiere aprobación/invitación)"
                    : "Private (requires approval/invite)"}
                </option>
                <option value="closed">
                  {lang === "es"
                    ? "Cerrada (solo invitación)"
                    : "Closed (invite only)"}
                </option>
              </select>
            </div>
          </div>

          {/* Normas de admisión y Tema Sala 3D */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === "es"
                  ? "Idioma de conversación (opcional)"
                  : "Conversation language (optional)"}
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {CLUB_LANGUAGES.map((l) => (
                  <option key={l.code || "any"} value={l.code}>
                    {lang === "es" ? l.labelEs : l.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === "es"
                  ? "Nivel mínimo de admisión"
                  : "Minimum join level"}
              </label>
              <input
                type="number"
                min={0}
                max={200}
                value={minLevel}
                onChange={(e) => setMinLevel(Math.max(0, Math.min(200, Number(e.target.value) || 0)))}
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <p className="mt-1 text-[10px] text-slate-400">
                {lang === "es" ? "0 = sin nivel mínimo" : "0 = no minimum level"}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                {lang === "es" ? "Tema de la Sala 3D" : "3D Room theme"}
              </label>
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
              <p className="mt-1 text-[10px] text-slate-400">
                {lang === "es"
                  ? "Más salas 3D próximamente."
                  : "More 3D rooms coming soon."}
              </p>
            </div>
          </div>

          {/* Selector visual de Insignia + Vista previa con marco de División 5 */}
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4">
              <ClubEmblem
                crestIcon={crestIcon}
                division={5}
                size="lg"
                alt="Vista previa de emblema"
              />
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-white">
                  {lang === "es"
                    ? "Insignia oficial del club (vista previa en División 5)"
                    : "Official club insignia (preview in Division 5)"}
                </p>
                <p className="text-[11px] text-slate-400 max-w-md">
                  {lang === "es"
                    ? "El marco de división se superpone automáticamente sobre tu insignia según la liga actual del club. Los capitanes podrán cambiarla cuando quieran."
                    : "The division frame is automatically overlaid on your insignia based on the club's current league. Captains can change it anytime."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {CLUB_INSIGNIA_IDS.map((id) => {
                const selected = crestIcon === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={id}
                    onClick={() => setCrestIcon(id)}
                    className={`relative flex items-center justify-center rounded-xl border p-1.5 transition cursor-pointer ${
                      selected
                        ? "border-amber-400 bg-amber-400/20 ring-2 ring-amber-400/50 scale-105"
                        : "border-white/10 bg-slate-900/70 hover:border-white/35"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/assets/clubs/insignias/${id}.png`}
                      alt={id}
                      className="h-11 w-11 object-contain"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              {lang === "es" ? "Crear club y abrir Sala 3D" : "Create Club & Open 3D Room"}
            </button>
          </div>
        </form>
      )}

      {/* Mis Clubes */}
      {myClubs.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            {lang === "es" ? "Mis clubes" : "My clubs"} ({myClubs.length})
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {myClubs.map((c) => (
              <ClubCard
                key={c.id}
                club={c}
                lang={lang}
                accent="amber"
                onSelect={() => setSelectedSlug(c.slug)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Directorio de Clubes Públicos */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {lang === "es" ? "Clubes públicos" : "Public clubs"} ({discoverClubs.length})
        </h3>
        {discoverClubs.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-6 text-center space-y-2">
            <Users className="mx-auto h-7 w-7 text-slate-500" />
            <p className="text-sm font-bold text-slate-200">
              {lang === "es"
                ? "Todavía no hay clubes públicos creados"
                : "No public clubs created yet"}
            </p>
            <p className="text-xs text-slate-400">
              {lang === "es"
                ? "Sé el primero en fundar un club CrazyPP y estrenar tu Sala 3D."
                : "Be the first to found a CrazyPP club and launch your 3D Room."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {discoverClubs.map((c) => (
              <ClubCard
                key={c.id}
                club={c}
                lang={lang}
                accent="cyan"
                onSelect={() => setSelectedSlug(c.slug)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
