"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { HubLang } from "@/config/panels";
import {
  CLUB_HALL_THEMES,
  CLUB_INSIGNIA_IDS,
  CLUB_LANGUAGES,
  CLUB_MAX_MEMBERS,
  getClubDivisionMeta,
  getClubLanguageLabel,
  resolveClubInsigniaId,
  type ChatChannel,
  type ClubDetail,
  type ClubHallTheme,
  type ClubInsigniaId,
  type ClubMessage,
  type ClubRole,
  type ClubVisibility,
  type PresenceRecord,
} from "@/lib/club-types";
import { ClubEmblem } from "@/components/ClubEmblem";
import { ClubCampaignPanel } from "@/components/sections/ClubCampaignPanel";
import { ClubRoomScene, type ClubCameraView } from "@/scene/ClubRoomScene";
import { supportsWebGL } from "@/scene/PortalScene";
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Flag,
  Globe,
  KeyRound,
  LogOut,
  MessageSquare,
  Newspaper,
  Send,
  Settings,
  Shield,
  Swords,
  Trash2,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
  VolumeX,
  Wifi,
  WifiOff,
  ExternalLink,
} from "lucide-react";

function formatRoleLabel(role: ClubRole, lang: HubLang): string {
  if (role === "owner" || role === "captain") {
    return lang === "es" ? "Capitán" : "Captain";
  }
  if (role === "recruiter") {
    return lang === "es" ? "Reclutador" : "Recruiter";
  }
  return lang === "es" ? "Miembro" : "Member";
}

interface ClubRoomViewProps {
  slug: string;
  inviteCode?: string;
  lang: HubLang;
  authenticated: boolean;
  onRequireAuth: () => void;
  onBack?: () => void;
}

export function ClubRoomView({
  slug,
  inviteCode,
  lang,
  authenticated,
  onRequireAuth,
  onBack,
}: ClubRoomViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const roomSceneRef = useRef<ClubRoomScene | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [detail, setDetail] = useState<ClubDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [camView, setCamView] = useState<ClubCameraView>("mesa");
  const [webglOk, setWebglOk] = useState(true);

  const [sideTab, setSideTab] = useState<"chat" | "members" | "news" | "campaign" | "invites" | "settings">("chat");
  const [channel, setChannel] = useState<ChatChannel>("general");
  const [messages, setMessages] = useState<ClubMessage[]>([]);
  const [msgText, setMsgText] = useState("");
  const [chatConnected, setChatConnected] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [joinStatus, setJoinStatus] = useState<string | null>(null);

  // Formularios de noticias, invitaciones y configuración
  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsKind, setNewsKind] = useState<"news" | "challenge" | "event">("news");
  const [editMotto, setEditMotto] = useState("");
  const [editCrestIcon, setEditCrestIcon] = useState<ClubInsigniaId>("club1");
  const [editLanguage, setEditLanguage] = useState("");
  const [editMinLevel, setEditMinLevel] = useState(0);
  const [editTheme, setEditTheme] = useState<ClubHallTheme>("club_classic");
  const [editVisibility, setEditVisibility] = useState<ClubVisibility>("public");
  const [actionFeedback, setActionFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadDetail = useCallback(async () => {
    setError(null);
    try {
      const qs = inviteCode ? `?invite=${encodeURIComponent(inviteCode)}` : "";
      const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}${qs}`);
      const data = (await res.json()) as { detail?: ClubDetail; error?: string };
      if (!res.ok || !data.detail) {
        setError(data.error || "No se pudo cargar el club.");
        setDetail(null);
        return;
      }
      setDetail(data.detail);
      setEditMotto(data.detail.club.motto);
      setEditCrestIcon(resolveClubInsigniaId(data.detail.club.crestIcon));
      setEditLanguage(data.detail.club.language ?? "");
      setEditMinLevel(Number(data.detail.club.minLevel ?? 0));
      setEditTheme(data.detail.club.hallTheme ?? "club_classic");
      setEditVisibility(data.detail.club.visibility);
    } catch {
      setError("Error de red cargando el club.");
    } finally {
      setLoading(false);
    }
  }, [slug, inviteCode]);

  const loadMessages = useCallback(async () => {
    if (!detail?.viewerRole) return;
    const res = await fetch(
      `/api/clubs/${encodeURIComponent(slug)}/messages?channel=${channel}`
    );
    if (!res.ok) return;
    const data = (await res.json()) as { messages?: ClubMessage[] };
    setMessages(data.messages ?? []);
  }, [slug, channel, detail?.viewerRole]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // Montar o actualizar la Sala 3D del Club
  useEffect(() => {
    if (!detail) return;
    if (!supportsWebGL()) {
      setWebglOk(false);
      return;
    }
    const el = mountRef.current;
    if (!el) return;

    const payload = {
      club: detail.club,
      memberCount: detail.members.length,
      onlineCount: detail.presence.length,
      news: detail.news,
      members: detail.members,
      presence: detail.presence,
    };

    if (!roomSceneRef.current) {
      roomSceneRef.current = new ClubRoomScene(el, payload);
    } else {
      roomSceneRef.current.updateData(payload);
    }
  }, [detail]);

  useEffect(() => {
    return () => {
      roomSceneRef.current?.dispose();
      roomSceneRef.current = null;
    };
  }, []);

  // Cargar historial y abrir conexión SSE en tiempo real (solo para miembros y se cierra al salir)
  useEffect(() => {
    if (!detail?.viewerRole) return;
    loadMessages();

    const es = new EventSource(`/api/clubs/${encodeURIComponent(slug)}/stream`);
    es.addEventListener("connected", () => setChatConnected(true));
    es.addEventListener("message", (ev) => {
      try {
        const msg = JSON.parse((ev as MessageEvent).data) as ClubMessage;
        if (msg.channel !== channel) return;
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
      } catch {}
    });
    es.addEventListener("message_deleted", (ev) => {
      try {
        const { messageId } = JSON.parse((ev as MessageEvent).data) as {
          messageId: string;
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, deletedAt: new Date().toISOString(), text: "[Mensaje eliminado por moderación]" }
              : m
          )
        );
      } catch {}
    });
    es.addEventListener("presence", (ev) => {
      try {
        const nextPresence = JSON.parse((ev as MessageEvent).data) as PresenceRecord[];
        setDetail((prev) => (prev ? { ...prev, presence: nextPresence } : prev));
      } catch {}
    });
    es.onerror = () => setChatConnected(false);

    // Heartbeat de presencia real en este club mientras la sala está abierta
    const sendClubHeartbeat = () => {
      fetch("/api/presence/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "hub", clubId: detail.club.id }),
      }).catch(() => {});
    };
    sendClubHeartbeat();
    const hbTimer = setInterval(sendClubHeartbeat, 20000);

    return () => {
      clearInterval(hbTimer);
      es.close();
      setChatConnected(false);
    };
  }, [detail?.viewerRole, detail?.club.id, slug, channel, loadMessages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleJoin() {
    if (!authenticated) {
      onRequireAuth();
      return;
    }
    setJoinStatus(null);
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode }),
    });
    const data = (await res.json()) as {
      joined?: boolean;
      pendingApproval?: boolean;
      error?: string;
    };
    if (!res.ok) {
      setJoinStatus(data.error || "No se pudo completar la solicitud.");
      return;
    }
    if (data.pendingApproval) {
      setJoinStatus("Solicitud enviada. Un capitán o propietario la revisará.");
    } else {
      setJoinStatus("¡Te has unido al club!");
      loadDetail();
    }
  }

  async function handleLeave() {
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/leave`, {
      method: "POST",
    });
    if (res.ok) {
      if (onBack) onBack();
      else loadDetail();
    } else {
      const d = (await res.json()) as { error?: string };
      setError(d.error || "No puedes abandonar el club ahora.");
    }
  }

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!msgText.trim()) return;
    setChatError(null);
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: msgText, channel, clientSource: "web" }),
    });
    const data = (await res.json()) as { message?: ClubMessage; error?: string };
    if (!res.ok) {
      setChatError(data.error || "Error enviando mensaje.");
      return;
    }
    setMsgText("");
    if (data.message) {
      setMessages((prev) =>
        prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!]
      );
    }
  }

  async function handleDeleteMessage(messageId: string) {
    await fetch(`/api/clubs/${encodeURIComponent(slug)}/messages`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
    });
  }

  async function handleReportMessage(messageId: string) {
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, reason: "Reportado desde el chat del club" }),
    });
    if (res.ok) {
      setChatError("Mensaje reportado al equipo de moderación.");
    }
  }

  async function handlePostNews(e: FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/news`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: newsKind, title: newsTitle, body: newsBody }),
    });
    if (res.ok) {
      setNewsTitle("");
      setNewsBody("");
      loadDetail();
    }
  }

  async function handleCreateInvite() {
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maxUses: 10, expiresHours: 72, requiresApproval: false }),
    });
    if (res.ok) loadDetail();
  }

  async function handleRevokeInvite(invitationId: string) {
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/invitations`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invitationId }),
    });
    if (res.ok) loadDetail();
  }

  async function handleMemberAction(payload: Record<string, unknown>) {
    setActionFeedback(null);
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}/members`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.ok) {
      loadDetail();
    } else {
      setActionFeedback({
        type: "err",
        text: data.error || "No se pudo completar la acción.",
      });
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setActionFeedback(null);
    const res = await fetch(`/api/clubs/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        motto: editMotto,
        crestIcon: editCrestIcon,
        language: editLanguage,
        minLevel: Number(editMinLevel) || 0,
        hallTheme: editTheme,
        visibility: editVisibility,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.ok) {
      setActionFeedback({
        type: "ok",
        text:
          lang === "es"
            ? "Cambios guardados y actualizados en la Sala 3D."
            : "Changes saved and updated in the 3D Room.",
      });
      loadDetail();
    } else {
      setActionFeedback({
        type: "err",
        text: data.error || "No se pudieron guardar los cambios.",
      });
    }
  }

  function copyText(key: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-300">Cargando sala 3D del club…</p>;
  }

  if (error || !detail) {
    return (
      <div className="space-y-4 py-6 text-center">
        <p className="text-sm text-rose-300">{error || "Club no disponible."}</p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Volver al directorio de clubes
          </button>
        )}
      </div>
    );
  }

  const { club, viewerRole, members, presence, news, pendingRequests, invitations } = detail;
  const isLeader = viewerRole === "owner" || viewerRole === "captain";
  const canInvite = isLeader || viewerRole === "recruiter";
  const presenceMap = new Map(presence.map((p) => [p.accountId, p]));

  return (
    <div className="space-y-5">
      {/* Cabecera del Club */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="cpp-focus-ring inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white hover:border-amber-400 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {lang === "es" ? "Clubes" : "Clubs"}
            </button>
          )}
          <ClubEmblem
            crestIcon={club.crestIcon}
            division={club.division}
            size="md"
            alt={club.name}
          />
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white flex flex-wrap items-center gap-2">
              {club.name}
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                [{club.tag}]
              </span>
              <span
                className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                style={{
                  borderColor: `${getClubDivisionMeta(club.division).accentHex}66`,
                  backgroundColor: `${getClubDivisionMeta(club.division).accentHex}22`,
                  color: getClubDivisionMeta(club.division).accentHex,
                }}
              >
                {lang === "es"
                  ? getClubDivisionMeta(club.division).labelEs
                  : getClubDivisionMeta(club.division).labelEn}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-mono text-amber-200">
                <Trophy className="h-2.5 w-2.5" />#{detail.ranking ?? 1}
              </span>
            </h2>
            <p className="text-xs text-amber-200/90">&ldquo;{club.motto}&rdquo;</p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-300">
              <span>
                {members.length}/{club.maxMembers || CLUB_MAX_MEMBERS}{" "}
                {lang === "es" ? "jugadores" : "players"}
              </span>
              {club.language && (
                <span className="inline-flex items-center gap-1 text-cyan-200">
                  <Globe className="h-2.5 w-2.5" />
                  {getClubLanguageLabel(club.language, lang)}
                </span>
              )}
              {club.minLevel > 0 && (
                <span className="inline-flex items-center gap-1 text-emerald-200">
                  <Shield className="h-2.5 w-2.5" />
                  {lang === "es"
                    ? `Nivel mín. ${club.minLevel}`
                    : `Min level ${club.minLevel}`}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/clubs/${club.slug}`}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400"
          >
            /clubs/{club.slug}
            <ExternalLink className="h-3 w-3" />
          </Link>

          {!viewerRole ? (
            <button
              type="button"
              onClick={handleJoin}
              className="cpp-focus-ring rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              {club.visibility === "public" && !inviteCode
                ? "Unirme al club"
                : "Solicitar / Usar invitación"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLeave}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          )}
        </div>
      </div>

      {joinStatus && (
        <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs text-emerald-100">
          {joinStatus}
        </p>
      )}

      {/* Grid principal: Sala 3D + Panel Social/Chat */}
      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Visor Sala 3D del Club */}
        <div className="space-y-2">
          <div className="relative h-[320px] sm:h-[380px] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950">
            {webglOk ? (
              <div ref={mountRef} className="h-full w-full" />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                WebGL no disponible para la Sala 3D.
              </div>
            )}

            <div className="absolute left-3 top-3 flex gap-1.5">
              {(["relax", "mesa", "estrategia"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setCamView(v);
                    roomSceneRef.current?.setView(v);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    camView === v
                      ? "border-amber-400 bg-amber-400 text-slate-950"
                      : "border-white/15 bg-slate-950/80 text-slate-200"
                  }`}
                >
                  <Camera className="h-3 w-3" />
                  {v === "relax" ? "Relax" : v === "mesa" ? "Mesa" : "Estrategia"}
                </button>
              ))}
            </div>

            <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/80 px-3 py-1 text-[11px] text-slate-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {presence.length} conectados · {members.length}/{club.maxMembers || 10} miembros
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 hidden sm:flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-300">
              {lang === "es"
                ? "WASD / Flechas: moverse · Arrastrar: mirar"
                : "WASD / Arrows: move · Drag: look"}
            </div>
          </div>

          {/* Actividad reciente */}
          <div className="rounded-xl border border-white/10 bg-slate-900/55 p-3 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Actividad reciente del club
            </p>
            {detail.activity.slice(0, 4).map((ev) => (
              <p key={ev.id} className="text-xs text-slate-300">
                • {ev.summary}
              </p>
            ))}
          </div>
        </div>

        {/* Panel derecho: Chat, Miembros, Noticias, Invitaciones, Ajustes */}
        <div className="flex flex-col rounded-2xl border border-white/12 bg-slate-950/75 overflow-hidden h-[480px]">
          <div className="flex border-b border-white/10 bg-slate-900/70 p-1.5 gap-1">
            {(
              [
                ["chat", "Chat", MessageSquare],
                ["members", `Miembros (${members.length})`, Users],
                ["news", "Noticias", Newspaper],
                ["campaign", lang === "es" ? "Campaña" : "Campaign", Swords],
                ...(canInvite ? ([["invites", "Invitar", KeyRound]] as const) : []),
                ...(isLeader ? ([["settings", "Club", Settings]] as const) : []),
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSideTab(id as typeof sideTab)}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[11px] font-bold cursor-pointer ${
                  sideTab === id
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          {/* TAB CHAT COMPARTIDO VR/WEB */}
          {sideTab === "chat" && (
            <div className="flex flex-1 flex-col min-h-0">
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-xs">
                <div className="flex gap-1.5">
                  {(["general", "announcements"] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className={`rounded-md px-2.5 py-1 font-bold cursor-pointer ${
                        channel === ch
                          ? "bg-cyan-400/20 text-cyan-200 border border-cyan-400/40"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      #{ch === "general" ? "general" : "anuncios"}
                    </button>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  {chatConnected ? (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                      En vivo
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-slate-500" />
                      {viewerRole ? "Reconectando" : "Solo miembros"}
                    </>
                  )}
                </span>
              </div>

              {!viewerRole ? (
                <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-slate-400">
                  Únete al club para participar en el chat compartido VR ↔ Web.
                </div>
              ) : (
                <>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                    {messages.length === 0 ? (
                      <p className="text-center text-xs text-slate-500 py-8">
                        Sin mensajes en #{channel}. ¡Saluda al club!
                      </p>
                    ) : (
                      messages.map((m) => (
                        <div
                          key={m.id}
                          className="group rounded-xl border border-white/10 bg-slate-900/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-white">
                                {m.authorDisplayName}
                              </span>
                              <span className="text-[10px] text-cyan-300">
                                @{m.authorHandle}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.2 text-[9px] font-extrabold uppercase ${
                                  m.clientSource === "vr"
                                    ? "bg-amber-400/20 text-amber-300"
                                    : "bg-cyan-400/15 text-cyan-200"
                                }`}
                              >
                                {m.clientSource}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                              {!m.deletedAt && (
                                <button
                                  type="button"
                                  title="Reportar mensaje"
                                  onClick={() => handleReportMessage(m.id)}
                                  className="text-slate-400 hover:text-amber-300 cursor-pointer"
                                >
                                  <Flag className="h-3 w-3" />
                                </button>
                              )}
                              {isLeader && !m.deletedAt && (
                                <button
                                  type="button"
                                  title="Eliminar mensaje"
                                  onClick={() => handleDeleteMessage(m.id)}
                                  className="text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="mt-1 text-slate-200 break-words">{m.text}</p>
                        </div>
                      ))
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {chatError && (
                    <p className="px-3 py-1 text-[11px] text-amber-300 bg-amber-400/10">
                      {chatError}
                    </p>
                  )}

                  <form
                    onSubmit={handleSendMessage}
                    className="flex gap-2 border-t border-white/10 p-2.5"
                  >
                    <input
                      type="text"
                      maxLength={500}
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder={`Escribir en #${channel === "general" ? "general" : "anuncios"}…`}
                      className="cpp-focus-ring flex-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="cpp-focus-ring inline-flex items-center justify-center rounded-xl bg-amber-400 px-3.5 text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* TAB MIEMBROS Y PRESENCIA REAL */}
          {sideTab === "members" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {actionFeedback && (
                <p
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                    actionFeedback.type === "err"
                      ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                      : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  }`}
                >
                  {actionFeedback.text}
                </p>
              )}
              {members.map((m) => {
                const live = presenceMap.get(m.accountId);
                const memberIsCaptain = m.role === "owner" || m.role === "captain";
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/65 p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            live ? "bg-emerald-400" : "bg-slate-600"
                          }`}
                        />
                        <span className="font-bold text-white truncate">{m.displayName}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            memberIsCaptain
                              ? "bg-amber-400/20 text-amber-300"
                              : "bg-white/10 text-slate-300"
                          }`}
                        >
                          {formatRoleLabel(m.role, lang)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        @{m.handle}
                        {live
                          ? ` · ${
                              live.status === "vr"
                                ? "Jugando en VR"
                                : live.status === "spectating"
                                  ? "Viendo retransmisión"
                                  : "En el Hub"
                            }`
                          : " · Desconectado"}
                      </p>
                    </div>

                    {isLeader && !memberIsCaptain && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title={
                            lang === "es"
                              ? "Ascender a Capitán"
                              : "Promote to Captain"
                          }
                          onClick={() =>
                            handleMemberAction({
                              action: "set_role",
                              targetAccountId: m.accountId,
                              role: "captain" as Exclude<ClubRole, "owner">,
                            })
                          }
                          className="rounded border border-amber-400/35 bg-amber-400/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-400/25 cursor-pointer"
                        >
                          {lang === "es" ? "↑ Capitán" : "↑ Captain"}
                        </button>
                        <button
                          type="button"
                          title="Silenciar 15 min"
                          onClick={() =>
                            handleMemberAction({
                              action: "mute",
                              targetAccountId: m.accountId,
                              minutes: 15,
                            })
                          }
                          className="rounded p-1 text-slate-400 hover:text-amber-300 cursor-pointer"
                        >
                          <VolumeX className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Expulsar"
                          onClick={() =>
                            handleMemberAction({
                              action: "kick",
                              targetAccountId: m.accountId,
                            })
                          }
                          className="rounded p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB NOTICIAS Y RETOS */}
          {sideTab === "news" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {isLeader && (
                <form
                  onSubmit={handlePostNews}
                  className="rounded-xl border border-white/10 bg-slate-900/80 p-3 space-y-2"
                >
                  <div className="flex gap-2">
                    <select
                      value={newsKind}
                      onChange={(e) => setNewsKind(e.target.value as typeof newsKind)}
                      className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-xs text-white"
                    >
                      <option value="news">Noticia</option>
                      <option value="challenge">Reto</option>
                      <option value="event">Evento</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={newsTitle}
                      onChange={(e) => setNewsTitle(e.target.value)}
                      placeholder="Título para la pantalla 3D…"
                      className="flex-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 text-xs text-white"
                    />
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={newsBody}
                    onChange={(e) => setNewsBody(e.target.value)}
                    placeholder="Detalle del anuncio o reto…"
                    className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 cursor-pointer"
                  >
                    Publicar en Sala 3D
                  </button>
                </form>
              )}

              {news.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-6">
                  Sin noticias ni retos publicados todavía.
                </p>
              ) : (
                news.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-white/10 bg-slate-900/60 p-3 space-y-1 text-xs"
                  >
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                      {n.kind}
                    </span>
                    <p className="font-bold text-white">{n.title}</p>
                    <p className="text-slate-300">{n.body}</p>
                    <p className="text-[10px] text-slate-500">@{n.authorHandle}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB CAMPAÑA v1.2 (PREVIEW + CATAPULTA 3D) */}
          {sideTab === "campaign" && (
            <ClubCampaignPanel
              division={club.division}
              lang={lang}
              onPreviewSalvo={(slotIndex, flightDurationMs) => {
                setCamView("estrategia");
                roomSceneRef.current?.setView("estrategia");
                roomSceneRef.current?.triggerCatapultSalvoPreview(slotIndex, flightDurationMs);
              }}
            />
          )}

          {/* TAB INVITACIONES Y SOLICITUDES */}
          {sideTab === "invites" && canInvite && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-white">Códigos de invitación</p>
                  <button
                    type="button"
                    onClick={handleCreateInvite}
                    className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-extrabold text-slate-950 cursor-pointer"
                  >
                    + Generar código
                  </button>
                </div>
                {invitations.map((inv) => {
                  const shareUrl = `${typeof window !== "undefined" ? window.location.origin : "https://crazypp.kendra.es"}/clubs/${club.slug}?invite=${inv.code}`;
                  return (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/70 p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-mono font-bold text-cyan-300">{inv.code}</p>
                        <p className="text-[10px] text-slate-400">
                          Usos: {inv.uses}/{inv.maxUses}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyText(inv.id, shareUrl)}
                          className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] text-white cursor-pointer"
                        >
                          {copiedKey === inv.id ? (
                            <Check className="h-3 w-3 text-emerald-300" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          Enlace
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(inv.id)}
                          className="rounded bg-rose-500/20 px-2 py-1 text-[11px] text-rose-200 cursor-pointer"
                        >
                          Revocar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {pendingRequests.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-amber-300">
                    Solicitudes pendientes ({pendingRequests.length})
                  </p>
                  {pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between rounded-xl border border-amber-400/25 bg-slate-900/70 p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">{req.displayName}</p>
                        <p className="text-[10px] text-slate-400">@{req.handle}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleMemberAction({
                              action: "review_request",
                              requestId: req.id,
                              approve: true,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded bg-emerald-400 px-2 py-1 font-bold text-slate-950 cursor-pointer"
                        >
                          <UserCheck className="h-3 w-3" />
                          Aceptar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleMemberAction({
                              action: "review_request",
                              requestId: req.id,
                              approve: false,
                            })
                          }
                          className="rounded bg-rose-500/20 px-2 py-1 text-rose-200 cursor-pointer"
                        >
                          Rechazar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB GESTIÓN DEL CLUB (SOLO CAPITANES) */}
          {sideTab === "settings" && isLeader && (
            <form
              onSubmit={handleSaveSettings}
              className="flex-1 overflow-y-auto p-3 space-y-3 text-xs"
            >
              <div className="flex items-center gap-1.5 text-amber-300 font-bold">
                <Shield className="h-4 w-4" />
                {lang === "es"
                  ? "Ajustes e insignia del club"
                  : "Club settings & insignia"}
              </div>

              {actionFeedback && (
                <p
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                    actionFeedback.type === "err"
                      ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                      : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  }`}
                >
                  {actionFeedback.text}
                </p>
              )}

              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/70 p-2.5">
                <ClubEmblem
                  crestIcon={editCrestIcon}
                  division={club.division}
                  size="md"
                  alt={club.name}
                />
                <p className="text-[11px] text-slate-300">
                  {lang === "es"
                    ? "Selecciona una nueva insignia para actualizar el emblema del club y su pared LOGO_CLUB en VR."
                    : "Select a new insignia to update the club badge and VR LOGO_CLUB wall."}
                </p>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {CLUB_INSIGNIA_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={id}
                    onClick={() => setEditCrestIcon(id)}
                    className={`flex items-center justify-center rounded-lg border p-1 cursor-pointer ${
                      editCrestIcon === id
                        ? "border-amber-400 bg-amber-400/20 ring-1 ring-amber-400"
                        : "border-white/10 bg-slate-900 hover:border-white/30"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/assets/clubs/insignias/${id}.png`}
                      alt={id}
                      className="h-9 w-9 object-contain"
                    />
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-slate-300 mb-1">
                  {lang === "es" ? "Lema del club" : "Club motto"}
                </label>
                <input
                  type="text"
                  maxLength={90}
                  value={editMotto}
                  onChange={(e) => setEditMotto(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1">
                    {lang === "es" ? "Idioma (opcional)" : "Language (optional)"}
                  </label>
                  <select
                    value={editLanguage}
                    onChange={(e) => setEditLanguage(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
                  >
                    {CLUB_LANGUAGES.map((l) => (
                      <option key={l.code || "any"} value={l.code}>
                        {lang === "es" ? l.labelEs : l.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">
                    {lang === "es" ? "Nivel mínimo" : "Min level"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={editMinLevel}
                    onChange={(e) =>
                      setEditMinLevel(Math.max(0, Math.min(200, Number(e.target.value) || 0)))
                    }
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1">
                    {lang === "es" ? "Tema de Sala 3D" : "3D Room theme"}
                  </label>
                  <select
                    value={editTheme}
                    onChange={(e) => setEditTheme(e.target.value as ClubHallTheme)}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
                  >
                    {CLUB_HALL_THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">
                    {lang === "es" ? "Visibilidad" : "Visibility"}
                  </label>
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value as ClubVisibility)}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-white"
                  >
                    <option value="public">{lang === "es" ? "Pública" : "Public"}</option>
                    <option value="private">{lang === "es" ? "Privada" : "Private"}</option>
                    <option value="closed">{lang === "es" ? "Cerrada" : "Closed"}</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-amber-400 py-2.5 font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                {lang === "es"
                  ? "Guardar cambios en el club"
                  : "Save club changes"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
