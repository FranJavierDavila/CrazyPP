"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  HUB_PANELS,
  getPanelById,
  type HubLang,
  type HubPanelConfig,
  type HubSectionId,
} from "@/config/panels";
import {
  PortalScene,
  supportsWebGL,
  type ScreenAnchor,
} from "@/scene/PortalScene";
import type { MaquinaState } from "@/scene/MaquinaRig";
import { DiscoverSection } from "./sections/DiscoverSection";
import { EnterVrSection } from "./sections/EnterVrSection";
import { ClubSection } from "./sections/ClubSection";
import { LiveSection } from "./sections/LiveSection";
import { PlayWebSection } from "./sections/PlayWebSection";
import { CompetitionsSection } from "./sections/CompetitionsSection";
import { BetaModal } from "./BetaModal";
import { ContactModal } from "./ContactModal";
import { AuthModal } from "./AuthModal";
import { ProfileDrawer, type MePayload } from "./ProfileDrawer";
import { HologramAnnouncementPanel } from "./HologramAnnouncementPanel";
import type { ClubNotification } from "@/lib/club-types";
import type {
  AnnouncementRecord,
  PublicAnnouncementsPayload,
} from "@/lib/announcement-types";
import {
  ArrowLeft,
  Bell,
  Compass,
  Gamepad2,
  Glasses,
  Globe,
  Mail,
  Radio,
  Sparkles,
  Trophy,
  User,
  Users,
} from "lucide-react";

function PanelIcon({ id, className }: { id: HubSectionId; className?: string }) {
  switch (id) {
    case "discover":
      return <Compass className={className} />;
    case "enter-vr":
      return <Glasses className={className} />;
    case "club":
      return <Users className={className} />;
    case "live":
      return <Radio className={className} />;
    case "play-web":
      return <Gamepad2 className={className} />;
    case "competitions":
      return <Trophy className={className} />;
  }
}

const LEFT_PANELS_AUTH = HUB_PANELS.filter((p) => p.side === "left");
const RIGHT_PANELS_AUTH = HUB_PANELS.filter((p) => p.side === "right");
const LEFT_PANELS_PUBLIC = [getPanelById("discover"), getPanelById("live")];
const RIGHT_PANELS_PUBLIC = [getPanelById("enter-vr"), getPanelById("play-web")];
const PUBLIC_PANELS = [
  getPanelById("discover"),
  getPanelById("enter-vr"),
  getPanelById("live"),
  getPanelById("play-web"),
];

export function PortalHub() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PortalScene | null>(null);
  const panelButtonRefs = useRef<Partial<Record<HubSectionId, HTMLButtonElement | null>>>({});

  const [lang, setLang] = useState<HubLang>("es");
  const [hoveredPanel, setHoveredPanel] = useState<HubSectionId | null>(null);
  const [activeSection, setActiveSection] = useState<HubSectionId | null>(null);
  const [betaOpen, setBetaOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<ClubNotification[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [me, setMe] = useState<MePayload>({ authenticated: false });
  const [sceneLoaded, setSceneLoaded] = useState(false);

  const refreshNotifications = useCallback(() => {
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : { unreadCount: 0, items: [] }))
      .then((d: { unreadCount?: number; items?: ClubNotification[] }) => {
        setUnreadNotifs(d.unreadCount ?? 0);
        setNotifications(d.items ?? []);
      })
      .catch(() => {});
  }, []);

  const refreshMe = useCallback(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((data: MePayload) => {
        setMe(data);
        if (data.authenticated) refreshNotifications();
      })
      .catch(() => setMe({ authenticated: false }));
  }, [refreshNotifications]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  // Si el usuario cierra sesión estando en una sección exclusiva de jugadores, volver al portal
  useEffect(() => {
    if (!me.authenticated && activeSection) {
      const cfg = getPanelById(activeSection);
      if (cfg.requiresAuth) {
        setActiveSection(null);
      }
    }
  }, [me.authenticated, activeSection]);

  // Heartbeat de presencia real en el Hub (solo cuando autenticado y visible)
  useEffect(() => {
    if (!me.authenticated) return;
    const ping = () => {
      if (document.hidden) return;
      fetch("/api/presence/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: activeSection === "live" ? "spectating" : "hub",
        }),
      }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, 25000);
    return () => clearInterval(timer);
  }, [me.authenticated, activeSection]);
  const [use2dFallback, setUse2dFallback] = useState(false);
  const [maquinaState, setMaquinaState] = useState<MaquinaState>("juggle");
  const [isMobile, setIsMobile] = useState(false);

  // Entrada directa en 1 clic a sesión VR (ENTRA1 same-origin iframe, solo en visores WebXR)
  const [xrSupported, setXrSupported] = useState(false);
  const [vrOverlayOpen, setVrOverlayOpen] = useState(false);
  const vrFrameRef = useRef<HTMLIFrameElement | null>(null);
  const vrFrameReadyRef = useRef(false);
  const vrPendingLaunchRef = useRef<"vr" | "ar" | null>(null);
  const vrPingTimerRef = useRef<number | null>(null);
  const langRef = useRef<HubLang>(lang);

  useEffect(() => {
    langRef.current = lang;
    try {
      if (vrFrameReadyRef.current && vrFrameRef.current?.contentWindow) {
        vrFrameRef.current.contentWindow.postMessage(
          { pp: "set-lang", l: lang },
          window.location.origin
        );
      }
    } catch {
      /* noop */
    }
  }, [lang]);

  // Auto-activar puente nativo PP_TEL en localStorage (mismo origen que /play/game.html)
  // y detectar WebXR para precargar el juego VR en segundo plano solo en visores compatibles
  useEffect(() => {
    try {
      if (!window.localStorage.getItem("pp_tel_endpoint")) {
        window.localStorage.setItem(
          "pp_tel_endpoint",
          `${window.location.origin}/api/telemetry`
        );
      }
    } catch {
      /* localStorage bloqueado */
    }

    let alive = true;
    const nav = navigator as Navigator & {
      xr?: { isSessionSupported?: (mode: string) => Promise<boolean> };
    };
    if (nav.xr && typeof nav.xr.isSessionSupported === "function") {
      nav.xr
        .isSessionSupported("immersive-vr")
        .then((ok) => {
          if (alive && ok) setXrSupported(true);
        })
        .catch(() => {});
    }

    const onFrameMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const d = ev.data as { pp?: string } | null;
      if (!d || d.pp !== "lista") return;
      vrFrameReadyRef.current = true;
      if (vrPingTimerRef.current !== null) {
        window.clearInterval(vrPingTimerRef.current);
        vrPingTimerRef.current = null;
      }
      if (vrPendingLaunchRef.current && vrFrameRef.current?.contentWindow) {
        const mode = vrPendingLaunchRef.current;
        vrPendingLaunchRef.current = null;
        try {
          vrFrameRef.current.contentWindow.postMessage(
            { pp: "set-lang", l: langRef.current },
            window.location.origin
          );
          vrFrameRef.current.contentWindow.postMessage(
            { pp: "jugar-vr", ar: mode === "ar" },
            window.location.origin
          );
        } catch {
          /* noop */
        }
      }
    };
    window.addEventListener("message", onFrameMessage);
    return () => {
      alive = false;
      window.removeEventListener("message", onFrameMessage);
      if (vrPingTimerRef.current !== null) {
        window.clearInterval(vrPingTimerRef.current);
        vrPingTimerRef.current = null;
      }
    };
  }, []);

  const closeVrOverlay = useCallback(() => {
    if (vrPingTimerRef.current !== null) {
      window.clearInterval(vrPingTimerRef.current);
      vrPingTimerRef.current = null;
    }
    vrPendingLaunchRef.current = null;
    setVrOverlayOpen(false);
    sceneRef.current?.setPaused(false);
  }, []);

  // Disparo síncrono dentro del gesto de clic para que Meta Quest Browser propague la activación WebXR
  const launchDirectVr = useCallback(
    (ar = false) => {
      try {
        window.localStorage.setItem("pp_lang", langRef.current);
      } catch {
        /* noop */
      }
      setActiveSection(null);
      sceneRef.current?.setPaused(true);
      setVrOverlayOpen(true);

      const win = vrFrameRef.current?.contentWindow;
      if (vrFrameReadyRef.current && win) {
        try {
          win.postMessage({ pp: "set-lang", l: langRef.current }, window.location.origin);
          win.postMessage({ pp: "jugar-vr", ar }, window.location.origin);
          return;
        } catch {
          /* fallback a polling */
        }
      }

      vrPendingLaunchRef.current = ar ? "ar" : "vr";
      const t0 = Date.now();
      if (vrPingTimerRef.current !== null) {
        window.clearInterval(vrPingTimerRef.current);
      }
      vrPingTimerRef.current = window.setInterval(() => {
        if (vrFrameReadyRef.current) {
          if (vrPingTimerRef.current !== null) {
            window.clearInterval(vrPingTimerRef.current);
            vrPingTimerRef.current = null;
          }
          return;
        }
        if (Date.now() - t0 > 15000) {
          if (vrPingTimerRef.current !== null) {
            window.clearInterval(vrPingTimerRef.current);
            vrPingTimerRef.current = null;
          }
          window.location.href = `/play/game.html?${ar ? "ar=1" : "vr=1"}`;
          return;
        }
        try {
          vrFrameRef.current?.contentWindow?.postMessage(
            { pp: "ping" },
            window.location.origin
          );
        } catch {
          /* noop */
        }
      }, 350);
    },
    []
  );

  // Sistema de Anuncios Holográficos de Máquina
  type AnnounceStage =
    | "idle"
    | "pointing"
    | "disintegrating"
    | "showing"
    | "collapsing"
    | "rematerializing";
  const [announcementsFeed, setAnnouncementsFeed] =
    useState<PublicAnnouncementsPayload | null>(null);
  const [announceStage, setAnnounceStage] = useState<AnnounceStage>("idle");
  const [announceIdx, setAnnounceIdx] = useState(0);
  const [announcePaused, setAnnouncePaused] = useState(false);
  const [announceHoverPaused, setAnnounceHoverPaused] = useState(false);
  const [announceMediaPaused, setAnnounceMediaPaused] = useState(false);
  const [announceProgress, setAnnounceProgress] = useState(0);
  const hasShownFirstAnnouncementRef = useRef(false);
  const announceElapsedMsRef = useRef(0);

  useEffect(() => {
    fetch("/api/announcements")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: (PublicAnnouncementsPayload & { ok?: boolean }) | null) => {
        if (data && data.settings && Array.isArray(data.items)) {
          setAnnouncementsFeed({ settings: data.settings, items: data.items });
        }
      })
      .catch(() => {});
  }, []);

  const triggerAnnouncementNow = useCallback(() => {
    if (!announcementsFeed || announcementsFeed.items.length === 0) return;
    if (announceStage !== "idle") return;
    hasShownFirstAnnouncementRef.current = true;
    announceElapsedMsRef.current = 0;
    setAnnounceProgress(0);
    setAnnouncePaused(false);
    setAnnounceHoverPaused(false);
    setAnnounceMediaPaused(false);
    setHoveredPanel(null);
    sceneRef.current?.setHoveredPanel(null);
    if (use2dFallback) {
      setAnnounceStage("showing");
    } else {
      sceneRef.current?.setAnnouncementPhase("pointing");
      setAnnounceStage("pointing");
    }
  }, [announcementsFeed, announceStage, use2dFallback]);

  const dismissAnnouncement = useCallback(
    (immediate = false) => {
      if (announceStage === "idle") return;
      if (immediate || use2dFallback || announceStage === "pointing") {
        sceneRef.current?.setAnnouncementPhase("none");
        setAnnounceStage("idle");
        setAnnounceProgress(0);
        return;
      }
      if (announceStage === "showing" || announceStage === "disintegrating") {
        setAnnounceStage("collapsing");
      }
    },
    [announceStage, use2dFallback]
  );

  // Temporizador automático para lanzar el siguiente anuncio holográfico
  useEffect(() => {
    if (announceStage !== "idle") return;
    if (!announcementsFeed || !announcementsFeed.settings.enabled) return;
    if (announcementsFeed.items.length === 0) return;
    if (activeSection || betaOpen || authOpen || profileOpen) return;
    if (announcementsFeed.settings.pauseOnHover && hoveredPanel) return;

    const waitSec = hasShownFirstAnnouncementRef.current
      ? announcementsFeed.settings.intervalSec
      : announcementsFeed.settings.initialDelaySec;
    const timer = window.setTimeout(() => {
      triggerAnnouncementNow();
    }, Math.max(3, waitSec) * 1000);

    return () => window.clearTimeout(timer);
  }, [
    announceStage,
    announcementsFeed,
    activeSection,
    betaOpen,
    authOpen,
    profileOpen,
    hoveredPanel,
    triggerAnnouncementNow,
  ]);

  // Máquina de estados de la coreografía 3D: pointing -> disintegrating -> showing -> collapsing -> rematerializing -> idle
  useEffect(() => {
    if (announceStage === "pointing") {
      sceneRef.current?.setAnnouncementPhase("pointing");
      const t = window.setTimeout(() => {
        sceneRef.current?.setAnnouncementPhase("disintegrating");
        setAnnounceStage("disintegrating");
      }, 1150);
      return () => window.clearTimeout(t);
    }

    if (announceStage === "disintegrating") {
      sceneRef.current?.setAnnouncementPhase("disintegrating");
      const t = window.setTimeout(() => {
        sceneRef.current?.setAnnouncementPhase("hidden");
        announceElapsedMsRef.current = 0;
        setAnnounceProgress(0);
        setAnnounceStage("showing");
      }, 720);
      return () => window.clearTimeout(t);
    }

    if (announceStage === "collapsing") {
      const t = window.setTimeout(() => {
        if (use2dFallback) {
          setAnnounceStage("idle");
          setAnnounceIdx((i) =>
            announcementsFeed && announcementsFeed.items.length > 0
              ? (i + 1) % announcementsFeed.items.length
              : 0
          );
        } else {
          sceneRef.current?.setAnnouncementPhase("rematerializing");
          setAnnounceStage("rematerializing");
        }
      }, 460);
      return () => window.clearTimeout(t);
    }

    if (announceStage === "rematerializing") {
      sceneRef.current?.setAnnouncementPhase("rematerializing");
      const t = window.setTimeout(() => {
        sceneRef.current?.setAnnouncementPhase("none");
        setAnnounceStage("idle");
        setAnnounceProgress(0);
        setAnnounceIdx((i) =>
          announcementsFeed && announcementsFeed.items.length > 0
            ? (i + 1) % announcementsFeed.items.length
            : 0
        );
      }, 740);
      return () => window.clearTimeout(t);
    }
  }, [announceStage, announcementsFeed, use2dFallback]);

  // Cuenta atrás suave del panel visible (pausa en hover, pausa manual o reproducción vídeo/audio)
  useEffect(() => {
    if (announceStage !== "showing") return;
    if (!announcementsFeed || announcementsFeed.items.length === 0) return;

    const current =
      announcementsFeed.items[announceIdx % announcementsFeed.items.length];
    const totalMs =
      Math.max(4, current.durationSec || announcementsFeed.settings.defaultDurationSec) *
      1000;
    const isEffectivelyPaused =
      announcePaused ||
      announceMediaPaused ||
      (announcementsFeed.settings.pauseOnHover && announceHoverPaused);

    if (isEffectivelyPaused) return;

    const tick = window.setInterval(() => {
      announceElapsedMsRef.current += 100;
      const ratio = Math.min(1, announceElapsedMsRef.current / totalMs);
      setAnnounceProgress(ratio);
      if (ratio >= 1) {
        window.clearInterval(tick);
        setAnnounceStage("collapsing");
      }
    }, 100);

    return () => window.clearInterval(tick);
  }, [
    announceStage,
    announceIdx,
    announcementsFeed,
    announcePaused,
    announceHoverPaused,
    announceMediaPaused,
  ]);

  const handleAnnouncementCta = useCallback(
    (item: AnnouncementRecord) => {
      dismissAnnouncement(true);
      if (item.ctaAction === "modal:beta") {
        setBetaOpen(true);
        return;
      }
      if (item.ctaAction === "url" && item.ctaUrl) {
        window.open(item.ctaUrl, "_blank", "noopener,noreferrer");
        return;
      }
      if (item.ctaAction.startsWith("section:")) {
        const sec = item.ctaAction.slice("section:".length) as HubSectionId;
        const cfg = getPanelById(sec);
        if (cfg.requiresAuth && !me.authenticated) {
          setAuthOpen(true);
          return;
        }
        setActiveSection(sec);
      }
    },
    [dismissAnnouncement, me.authenticated]
  );

  const leftPanels = me.authenticated ? LEFT_PANELS_AUTH : LEFT_PANELS_PUBLIC;
  const rightPanels = me.authenticated ? RIGHT_PANELS_AUTH : RIGHT_PANELS_PUBLIC;
  const visiblePanels = me.authenticated ? HUB_PANELS : PUBLIC_PANELS;

  const syncDomPanelAnchors = useCallback(() => {
    const host = canvasHostRef.current;
    const portal = sceneRef.current;
    if (!host || !portal) return;

    const hostRect = host.getBoundingClientRect();
    if (hostRect.width <= 0 || hostRect.height <= 0) return;

    const next: Partial<Record<HubSectionId, ScreenAnchor>> = {};
    for (const panel of visiblePanels) {
      const btn = panelButtonRefs.current[panel.id];
      if (!btn) continue;
      const r = btn.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;

      // Borde interior exacto enfrentado a Máquina (derecho para paneles izq, izquierdo para paneles der)
      const edgeX = panel.side === "left" ? r.right : r.left;
      const centerY = r.top + r.height / 2;
      next[panel.id] = {
        x: (edgeX - hostRect.left) / hostRect.width,
        y: (centerY - hostRect.top) / hostRect.height,
      };
    }
    portal.setPanelScreenAnchors(next);
  }, [visiblePanels]);

  // Recalcular balizas 3D al alternar entre layout público (4 paneles) y jugador autenticado (6 paneles)
  useEffect(() => {
    requestAnimationFrame(() => syncDomPanelAnchors());
  }, [me.authenticated, syncDomPanelAnchors]);

  // Detectar viewport móvil y soporte WebGL / reduced-motion
  useEffect(() => {
    const updateViewport = () => {
      setIsMobile(window.innerWidth < 860);
      requestAnimationFrame(() => syncDomPanelAnchors());
    };
    updateViewport();
    window.addEventListener("resize", updateViewport);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || !supportsWebGL()) {
      setUse2dFallback(true);
      setSceneLoaded(true);
      return () => window.removeEventListener("resize", updateViewport);
    }

    const host = canvasHostRef.current;
    if (!host) {
      return () => window.removeEventListener("resize", updateViewport);
    }

    const portal = new PortalScene(host, {
      onLoaded: () => {
        setSceneLoaded(true);
        requestAnimationFrame(() => syncDomPanelAnchors());
      },
      onError: () => {
        setUse2dFallback(true);
        setSceneLoaded(true);
      },
      onStateChange: (st) => setMaquinaState(st),
    });
    sceneRef.current = portal;

    const ro = new ResizeObserver(() => {
      requestAnimationFrame(() => syncDomPanelAnchors());
    });
    ro.observe(host);
    requestAnimationFrame(() => syncDomPanelAnchors());

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateViewport);
      portal.dispose();
      sceneRef.current = null;
    };
  }, [syncDomPanelAnchors]);

  // Pausar la escena del portal cuando se abre una sub-escena 3D o el juego VR (ahorro GPU/móvil)
  useEffect(() => {
    const heavy3dOpen =
      vrOverlayOpen ||
      activeSection === "live" ||
      activeSection === "play-web" ||
      activeSection === "club";
    sceneRef.current?.setPaused(heavy3dOpen);
  }, [activeSection, vrOverlayOpen]);

  // Atajo Escape para cerrar sección activa, anuncio holográfico o modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (betaOpen) {
          setBetaOpen(false);
        } else if (activeSection) {
          setActiveSection(null);
        } else if (announceStage !== "idle") {
          dismissAnnouncement();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeSection, betaOpen, announceStage, dismissAnnouncement]);

  const handlePanelHover = useCallback(
    (id: HubSectionId | null) => {
      if (id) {
        if (announceStage === "pointing") {
          dismissAnnouncement(true);
        }
        syncDomPanelAnchors();
      }
      setHoveredPanel(id);
      if (announceStage === "idle" || announceStage === "pointing") {
        sceneRef.current?.setHoveredPanel(id);
      }
    },
    [syncDomPanelAnchors, announceStage, dismissAnnouncement]
  );

  const handleOpenSection = useCallback(
    (id: HubSectionId) => {
      if (announceStage !== "idle") {
        dismissAnnouncement(true);
      }
      const cfg = getPanelById(id);
      if (cfg.requiresAuth && !me.authenticated) {
        setAuthOpen(true);
        return;
      }
      // En visores compatibles con WebXR (Meta Quest): 1 clic directo a sesión VR sin pantallas intermedias
      if (id === "enter-vr" && xrSupported) {
        launchDirectVr(false);
        return;
      }
      sceneRef.current?.confirmPanel(id);
      setHoveredPanel(id);
      window.setTimeout(() => {
        setActiveSection(id);
      }, 170);
    },
    [announceStage, dismissAnnouncement, me.authenticated, xrSupported, launchDirectVr]
  );

  const handleMobilePanelTap = useCallback(
    (panel: HubPanelConfig) => {
      if (hoveredPanel !== panel.id) {
        handlePanelHover(panel.id);
      } else {
        handleOpenSection(panel.id);
      }
    },
    [hoveredPanel, handlePanelHover, handleOpenSection]
  );

  const activePanelConfig = activeSection ? getPanelById(activeSection) : null;

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col">
      {/* Barra superior */}
      <header className="relative z-30 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => setActiveSection(null)}
          className="cpp-focus-ring flex items-center gap-2.5 rounded-xl px-2 py-1 text-left cursor-pointer"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/brand/logo-192.png"
            alt="CrazyPP"
            className="h-9 w-9 rounded-lg border border-amber-400/40"
          />
          <div>
            <p className="text-sm sm:text-base font-extrabold tracking-wide text-white leading-none">
              CRAZY<span className="text-amber-400">PP</span>{" "}
              <span className="text-cyan-300 font-semibold">HUB</span>
            </p>
            <p className="text-[10px] sm:text-[11px] text-slate-400">
              {lang === "es" ? "Universo Crazy Ping Pong VR" : "Crazy Ping Pong VR Universe"}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {announcementsFeed && announcementsFeed.items.length > 0 && !activeSection && (
            <button
              type="button"
              onClick={() =>
                announceStage === "idle"
                  ? triggerAnnouncementNow()
                  : dismissAnnouncement()
              }
              className="cpp-focus-ring hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/12 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/22 cursor-pointer"
            >
              <Radio className="h-3.5 w-3.5 text-cyan-300" />
              {announceStage === "idle"
                ? lang === "es"
                  ? "Novedades"
                  : "Highlights"
                : lang === "es"
                  ? "Volver a Máquina"
                  : "Back to Máquina"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/75 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-cyan-400/50 cursor-pointer"
          >
            <Mail className="h-3.5 w-3.5 text-cyan-300" />
            <span className="hidden sm:inline">
              {lang === "es" ? "Contacto" : "Contact"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLang((l) => (l === "es" ? "en" : "es"))}
            aria-label={lang === "es" ? "Cambiar a inglés" : "Switch to Spanish"}
            className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/75 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-cyan-400/50 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-cyan-300" />
            {lang.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => setBetaOpen(true)}
            className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-slate-950 transition hover:bg-amber-300 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {lang === "es" ? "Acceso Beta" : "Beta Access"}
          </button>

          {me.authenticated && me.profile ? (
            <div className="relative flex items-center gap-2">
              <button
                type="button"
                aria-label="Notificaciones"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next && unreadNotifs > 0) {
                    fetch("/api/notifications", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({}),
                    })
                      .then(() => setUnreadNotifs(0))
                      .catch(() => {});
                  }
                }}
                className="cpp-focus-ring relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-slate-900/75 text-slate-200 hover:border-amber-400 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="cpp-glass absolute right-0 top-11 z-40 w-72 rounded-2xl p-3 space-y-2 text-xs">
                  <p className="font-bold text-amber-300">Notificaciones</p>
                  {notifications.length === 0 ? (
                    <p className="text-slate-400 py-2">Sin notificaciones nuevas.</p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto space-y-1.5">
                      {notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className="rounded-lg border border-white/10 bg-slate-900/70 p-2"
                        >
                          <p className="font-bold text-white">{n.title}</p>
                          <p className="text-[11px] text-slate-300">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25 cursor-pointer"
              >
                <User className="h-3.5 w-3.5 text-cyan-300" />
                @{me.profile.handle}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/75 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400/60 cursor-pointer"
            >
              <User className="h-3.5 w-3.5" />
              {lang === "es" ? "Entrar / Cuenta" : "Sign In"}
            </button>
          )}
        </div>
      </header>

      {/* Escena principal de Máquina + Paneles flotantes */}
      <main className="relative flex-1 flex flex-col">
        <section
          aria-label={lang === "es" ? "Portal interactivo con Máquina" : "Interactive Máquina Portal"}
          className={`relative w-full ${
            isMobile ? "h-[46vh] min-h-[300px]" : "flex-1 min-h-[600px]"
          }`}
        >
          {/* Canvas 3D WebGL */}
          {!use2dFallback && (
            <div
              ref={canvasHostRef}
              className="absolute inset-0 h-full w-full"
              aria-hidden="true"
            />
          )}

          {/* Fallback 2D accesible (sin WebGL o prefers-reduced-motion) */}
          {use2dFallback && (
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <div className="relative flex flex-col items-center">
                <div className="relative h-64 w-64 sm:h-80 sm:w-80 overflow-hidden rounded-full border-2 border-cyan-400/45 shadow-[0_0_60px_rgba(53,224,255,0.22)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/droide/droide_idle.jpg"
                    alt="Máquina, anfitrión de CrazyPP Hub"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Velo progresivo de carga ligera */}
          {!sceneLoaded && !use2dFallback && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
              <div className="cpp-animate-pulse-soft h-36 w-36 rounded-full border border-cyan-400/40 bg-cyan-500/10 flex items-center justify-center">
                <span className="text-xs font-bold tracking-widest text-cyan-200">
                  MÁQUINA
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {lang === "es" ? "Cargando anfitrión 3D…" : "Loading 3D host…"}
              </p>
            </div>
          )}

          {/* Indicador sutil de estado de Máquina en la base */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 hidden md:flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/75 px-4 py-1.5 text-xs text-slate-300 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            <span>
              {announceStage === "pointing"
                ? lang === "es"
                  ? "Máquina prepara un anuncio holográfico…"
                  : "Máquina is launching a holographic broadcast…"
                : announceStage === "showing" || announceStage === "collapsing"
                  ? lang === "es"
                    ? "Proyección holográfica activa · Pasa el cursor para pausar"
                    : "Holographic broadcast active · Hover to pause"
                  : hoveredPanel
                    ? `${lang === "es" ? "Máquina señala:" : "Máquina points to:"} ${
                        getPanelById(hoveredPanel).title[lang]
                      }`
                    : lang === "es"
                      ? "Pasa el cursor o usa Tab sobre un panel para interactuar con Máquina"
                      : "Hover or Tab a panel to interact with Máquina"}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-500">
              [{maquinaState}]
            </span>
          </div>

          {/* Contenedor Holográfico Futurista de Anuncios (emerge del cono al desintegrarse Máquina) */}
          {(announceStage === "showing" || announceStage === "collapsing") &&
            announcementsFeed &&
            announcementsFeed.items.length > 0 && (
              <HologramAnnouncementPanel
                announcement={
                  announcementsFeed.items[
                    announceIdx % announcementsFeed.items.length
                  ]
                }
                index={announceIdx % announcementsFeed.items.length}
                total={announcementsFeed.items.length}
                lang={lang}
                exiting={announceStage === "collapsing"}
                paused={announcePaused}
                progress={announceProgress}
                onHoverChange={setAnnounceHoverPaused}
                onMediaInteract={setAnnounceMediaPaused}
                onTogglePause={() => setAnnouncePaused((p) => !p)}
                onPrev={() => {
                  announceElapsedMsRef.current = 0;
                  setAnnounceProgress(0);
                  setAnnounceIdx((i) =>
                    (i - 1 + announcementsFeed.items.length) %
                    announcementsFeed.items.length
                  );
                }}
                onNext={() => {
                  announceElapsedMsRef.current = 0;
                  setAnnounceProgress(0);
                  setAnnounceIdx(
                    (i) => (i + 1) % announcementsFeed.items.length
                  );
                }}
                onClose={() => dismissAnnouncement()}
                onCta={handleAnnouncementCta}
              />
            )}

          {/* Paneles flotantes en arco responsive (anclados al 3D en tiempo real) */}
          {!isMobile && (
            <nav
              aria-label={lang === "es" ? "Secciones principales" : "Main sections"}
              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-between px-4 lg:px-10 xl:px-16 pb-10"
            >
              {/* Columna izquierda */}
              <div className="flex flex-col gap-5 xl:gap-7">
                {leftPanels.map((panel, idx) => {
                  const isSelected = hoveredPanel === panel.id;
                  const arcOffset =
                    leftPanels.length === 2
                      ? "translate-x-2 lg:translate-x-4"
                      : idx === 1
                        ? "translate-x-0"
                        : "translate-x-3 lg:translate-x-6";
                  return (
                    <button
                      key={panel.id}
                      ref={(el) => {
                        panelButtonRefs.current[panel.id] = el;
                      }}
                      type="button"
                      onMouseEnter={() => handlePanelHover(panel.id)}
                      onMouseLeave={() => handlePanelHover(null)}
                      onFocus={() => handlePanelHover(panel.id)}
                      onBlur={() => handlePanelHover(null)}
                      onClick={() => handleOpenSection(panel.id)}
                      className={`pointer-events-auto cpp-focus-ring relative w-[220px] lg:w-[248px] xl:w-[270px] rounded-2xl p-4 text-left transition-all duration-200 cursor-pointer ${arcOffset} ${
                        isSelected
                          ? "cpp-glass-active scale-[1.03]"
                          : "cpp-glass hover:scale-[1.015]"
                      }`}
                    >
                      {/* Punto conector interior exacto hacia el haz 3D */}
                      <span
                        aria-hidden="true"
                        className={`absolute -right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-slate-950 transition-transform ${
                          isSelected ? "scale-125" : "opacity-70"
                        }`}
                        style={{
                          backgroundColor: isSelected ? "#ffd257" : panel.accentHex,
                          boxShadow: isSelected ? "0 0 12px #ffd257" : "none",
                        }}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: `${panel.accentHex}22`,
                            color: panel.accentHex,
                          }}
                        >
                          <PanelIcon id={panel.id} className="h-4 w-4" />
                        </span>
                        {panel.badge && (
                          <span
                            className="rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider"
                            style={{
                              backgroundColor: `${panel.accentHex}24`,
                              color: panel.accentHex,
                            }}
                          >
                            {panel.badge[lang]}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2.5 text-sm xl:text-base font-extrabold tracking-wide text-white">
                        {panel.title[lang]}
                      </h2>
                      <p className="mt-1 text-xs leading-snug text-slate-300">
                        {panel.subtitle[lang]}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Columna derecha */}
              <div className="flex flex-col gap-5 xl:gap-7">
                {rightPanels.map((panel, idx) => {
                  const isSelected = hoveredPanel === panel.id;
                  const arcOffset =
                    rightPanels.length === 2
                      ? "-translate-x-2 lg:-translate-x-4"
                      : idx === 1
                        ? "translate-x-0"
                        : "-translate-x-3 lg:-translate-x-6";
                  return (
                    <button
                      key={panel.id}
                      ref={(el) => {
                        panelButtonRefs.current[panel.id] = el;
                      }}
                      type="button"
                      onMouseEnter={() => handlePanelHover(panel.id)}
                      onMouseLeave={() => handlePanelHover(null)}
                      onFocus={() => handlePanelHover(panel.id)}
                      onBlur={() => handlePanelHover(null)}
                      onClick={() => handleOpenSection(panel.id)}
                      className={`pointer-events-auto cpp-focus-ring relative w-[220px] lg:w-[248px] xl:w-[270px] rounded-2xl p-4 text-left transition-all duration-200 cursor-pointer ${arcOffset} ${
                        isSelected
                          ? "cpp-glass-active scale-[1.03]"
                          : "cpp-glass hover:scale-[1.015]"
                      }`}
                    >
                      {/* Punto conector interior exacto hacia el haz 3D */}
                      <span
                        aria-hidden="true"
                        className={`absolute -left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-slate-950 transition-transform ${
                          isSelected ? "scale-125" : "opacity-70"
                        }`}
                        style={{
                          backgroundColor: isSelected ? "#ffd257" : panel.accentHex,
                          boxShadow: isSelected ? "0 0 12px #ffd257" : "none",
                        }}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: `${panel.accentHex}22`,
                            color: panel.accentHex,
                          }}
                        >
                          <PanelIcon id={panel.id} className="h-4 w-4" />
                        </span>
                        {panel.badge && (
                          <span
                            className="rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider"
                            style={{
                              backgroundColor: `${panel.accentHex}24`,
                              color: panel.accentHex,
                            }}
                          >
                            {panel.badge[lang]}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2.5 text-sm xl:text-base font-extrabold tracking-wide text-white">
                        {panel.title[lang]}
                      </h2>
                      <p className="mt-1 text-xs leading-snug text-slate-300">
                        {panel.subtitle[lang]}
                      </p>
                    </button>
                  );
                })}
              </div>
            </nav>
          )}
        </section>

        {/* Navegación móvil compacta sincronizada con Máquina */}
        {isMobile && (
          <nav
            aria-label={lang === "es" ? "Secciones principales móvil" : "Mobile main sections"}
            className="relative z-20 px-4 pb-8 pt-2 space-y-3"
          >
            <p className="text-center text-xs text-slate-300">
              {hoveredPanel
                ? `${lang === "es" ? "Toca de nuevo para abrir" : "Tap again to open"} ${
                    getPanelById(hoveredPanel).title[lang]
                  }`
                : lang === "es"
                  ? "Toca un panel para que Máquina te guíe"
                  : "Tap a panel and Máquina will point to it"}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {visiblePanels.map((panel) => {
                const isSelected = hoveredPanel === panel.id;
                return (
                  <button
                    key={panel.id}
                    type="button"
                    onClick={() => handleMobilePanelTap(panel)}
                    className={`cpp-focus-ring rounded-2xl p-3.5 text-left transition cursor-pointer ${
                      isSelected ? "cpp-glass-active" : "cpp-glass"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: `${panel.accentHex}22`,
                          color: panel.accentHex,
                        }}
                      >
                        <PanelIcon id={panel.id} className="h-4 w-4" />
                      </span>
                      {panel.badge && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-extrabold"
                          style={{
                            backgroundColor: `${panel.accentHex}24`,
                            color: panel.accentHex,
                          }}
                        >
                          {panel.badge[lang]}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 text-xs font-extrabold text-white">
                      {panel.title[lang]}
                    </h2>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-300 line-clamp-2">
                      {panel.subtitle[lang]}
                    </p>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </main>

      {/* Panel superpuesto de sección activa */}
      {activeSection && activePanelConfig && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={activePanelConfig.title[lang]}
        >
          <div className="cpp-glass flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSection(null)}
                  className="cpp-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white hover:border-amber-400 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {lang === "es" ? "Volver a Máquina" : "Back to Máquina"}
                </button>
                <span className="text-sm sm:text-base font-extrabold tracking-wide text-amber-300">
                  {activePanelConfig.title[lang]}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBetaOpen(true)}
                className="cpp-focus-ring hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400/25 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {lang === "es" ? "Solicitar Beta" : "Request Beta"}
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6">
              {activeSection === "discover" && (
                <DiscoverSection
                  lang={lang}
                  authenticated={Boolean(me.authenticated)}
                  onNavigate={handleOpenSection}
                  onOpenBeta={() => setBetaOpen(true)}
                />
              )}
              {activeSection === "enter-vr" && (
                <EnterVrSection
                  lang={lang}
                  onOpenBeta={() => setBetaOpen(true)}
                  onLaunchDirectVr={xrSupported ? () => launchDirectVr(false) : undefined}
                />
              )}
              {activeSection === "club" &&
                (me.authenticated ? (
                  <ClubSection
                    lang={lang}
                    authenticated={Boolean(me.authenticated)}
                    onRequireAuth={() => setAuthOpen(true)}
                  />
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm font-bold text-white">
                      {lang === "es"
                        ? "Mi Club es exclusivo para jugadores registrados de CrazyPP."
                        : "My Club is exclusive to signed-in CrazyPP players."}
                    </p>
                    <button
                      type="button"
                      onClick={() => setAuthOpen(true)}
                      className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                    >
                      {lang === "es" ? "Iniciar sesión / Crear cuenta" : "Sign In / Register"}
                    </button>
                  </div>
                ))}
              {activeSection === "live" && <LiveSection lang={lang} />}
              {activeSection === "play-web" && <PlayWebSection lang={lang} />}
              {activeSection === "competitions" &&
                (me.authenticated ? (
                  <CompetitionsSection lang={lang} onOpenBeta={() => setBetaOpen(true)} />
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm font-bold text-white">
                      {lang === "es"
                        ? "Competiciones es exclusivo para jugadores registrados de CrazyPP."
                        : "Competitions is exclusive to signed-in CrazyPP players."}
                    </p>
                    <button
                      type="button"
                      onClick={() => setAuthOpen(true)}
                      className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                    >
                      {lang === "es" ? "Iniciar sesión / Crear cuenta" : "Sign In / Register"}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      <BetaModal open={betaOpen} lang={lang} onClose={() => setBetaOpen(false)} />
      <ContactModal open={contactOpen} lang={lang} onClose={() => setContactOpen(false)} />
      <AuthModal
        open={authOpen}
        lang={lang}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={refreshMe}
      />
      <ProfileDrawer
        open={profileOpen}
        lang={lang}
        me={me}
        onClose={() => setProfileOpen(false)}
        onRefresh={refreshMe}
      />

      {/* Iframe same-origin precargado (ENTRA1) solo en dispositivos WebXR para entrar en VR en 1 clic */}
      {xrSupported && (
        <div
          className={`fixed inset-0 transition-opacity duration-300 ${
            vrOverlayOpen
              ? "z-50 opacity-100 pointer-events-auto bg-slate-950"
              : "-z-10 opacity-0 pointer-events-none"
          }`}
        >
          <iframe
            ref={vrFrameRef}
            src="/play/game.html"
            title="CrazyPP VR"
            allow="xr-spatial-tracking; autoplay; microphone"
            className="h-full w-full border-0"
          />
          {vrOverlayOpen && (
            <button
              type="button"
              onClick={closeVrOverlay}
              className="cpp-focus-ring fixed left-3 top-3 z-[60] inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md hover:border-amber-400 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {lang === "es" ? "Volver al Hub" : "Back to Hub"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
