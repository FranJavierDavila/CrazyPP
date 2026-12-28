export type HubSectionId =
  | "discover"
  | "enter-vr"
  | "club"
  | "live"
  | "play-web"
  | "competitions";

export type HubLang = "es" | "en";

export interface HubPanelConfig {
  id: HubSectionId;
  side: "left" | "right";
  order: number;
  anchorDesktop: [number, number, number];
  accentHex: string;
  requiresAuth?: boolean;
  badge?: Record<HubLang, string>;
  title: Record<HubLang, string>;
  subtitle: Record<HubLang, string>;
  cta: Record<HubLang, string>;
}

export const HUB_PANELS: readonly HubPanelConfig[] = [
  {
    id: "discover",
    side: "left",
    order: 0,
    anchorDesktop: [-1.52, 1.54, 0.26],
    accentHex: "#35e0ff",
    title: { es: "CONOCE CRAZYPP", en: "DISCOVER CRAZYPP" },
    subtitle: {
      es: "Física real, rivales IA, palas PAL1 y Meta Quest",
      en: "Real physics, AI rivals, PAL1 paddles & Meta Quest",
    },
    cta: { es: "Explorar universo", en: "Explore universe" },
  },
  {
    id: "club",
    side: "left",
    order: 1,
    anchorDesktop: [-1.72, 1.10, 0.42],
    accentHex: "#a78bfa",
    requiresAuth: true,
    badge: { es: "SALA 3D", en: "3D ROOM" },
    title: { es: "MI CLUB", en: "MY CLUB" },
    subtitle: {
      es: "Sala social 3D, chat VR/web y roles de equipo",
      en: "3D social room, shared VR/web chat & team roles",
    },
    cta: { es: "Ver avance del club", en: "Preview clubs" },
  },
  {
    id: "competitions",
    side: "left",
    order: 2,
    anchorDesktop: [-1.46, 0.66, 0.30],
    accentHex: "#f59e0b",
    requiresAuth: true,
    title: { es: "COMPETICIONES", en: "COMPETITIONS" },
    subtitle: {
      es: "Torneos, temporadas y rankings separados VR/web",
      en: "Tournaments, seasons & separate VR/web rankings",
    },
    cta: { es: "Ver estructura", en: "View competitions" },
  },
  {
    id: "enter-vr",
    side: "right",
    order: 3,
    anchorDesktop: [1.52, 1.54, 0.26],
    accentHex: "#ffd257",
    badge: { es: "META QUEST", en: "META QUEST" },
    title: { es: "ENTRAR EN VR", en: "ENTER VR" },
    subtitle: {
      es: "Acceso directo a /play, PWA y juego local sin registro",
      en: "Direct /play launch, PWA & local play without signup",
    },
    cta: { es: "Abrir acceso VR", en: "Launch VR access" },
  },
  {
    id: "live",
    side: "right",
    order: 4,
    anchorDesktop: [1.72, 1.10, 0.42],
    accentHex: "#fb7185",
    badge: { es: "DEMO 3D", en: "3D DEMO" },
    title: { es: "EN DIRECTO", en: "LIVE" },
    subtitle: {
      es: "Demostración permanente Máquina vs IA y CRAZY TV",
      en: "Permanent Máquina vs AI demo & CRAZY TV",
    },
    cta: { es: "Ver arena 3D", en: "Watch 3D arena" },
  },
  {
    id: "play-web",
    side: "right",
    order: 5,
    anchorDesktop: [1.46, 0.66, 0.30],
    accentHex: "#34d399",
    badge: { es: "JUGABLE", en: "PLAYABLE" },
    title: { es: "JUEGA SIN VISOR", en: "PLAY WITHOUT VR" },
    subtitle: {
      es: "Minijuego 3D: Desafío de Máquina en navegador",
      en: "3D Minigame: Máquina Challenge in your browser",
    },
    cta: { es: "Jugar ahora", en: "Play now" },
  },
] as const;

export function getPanelById(id: HubSectionId): HubPanelConfig {
  const found = HUB_PANELS.find((p) => p.id === id);
  if (!found) {
    throw new Error(`Panel desconocido: ${id}`);
  }
  return found;
}
