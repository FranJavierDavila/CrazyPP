export const ANNOUNCEMENT_CATEGORIES = [
  "season",
  "rival",
  "tournament",
  "event",
  "update",
  "community",
] as const;

export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<
  AnnouncementCategory,
  { es: string; en: string; accent: string }
> = {
  season: { es: "Temporada", en: "Season", accent: "#ffd257" },
  rival: { es: "Nuevo Rival", en: "New Rival", accent: "#fb7185" },
  tournament: { es: "Campeonato", en: "Tournament", accent: "#f59e0b" },
  event: { es: "Evento", en: "Event", accent: "#35e0ff" },
  update: { es: "Novedad", en: "Update", accent: "#34d399" },
  community: { es: "Comunidad", en: "Community", accent: "#a78bfa" },
};

export const ANNOUNCEMENT_MEDIA_KINDS = [
  "none",
  "image",
  "video",
  "audio",
] as const;

export type AnnouncementMediaKind = (typeof ANNOUNCEMENT_MEDIA_KINDS)[number];

export const ANNOUNCEMENT_CTA_ACTIONS = [
  "none",
  "section:discover",
  "section:enter-vr",
  "section:club",
  "section:live",
  "section:play-web",
  "section:competitions",
  "modal:beta",
  "url",
] as const;

export type AnnouncementCtaAction = (typeof ANNOUNCEMENT_CTA_ACTIONS)[number];

export interface AnnouncementRecord {
  id: string;
  title: string;
  subtitle?: string;
  body: string;
  category: AnnouncementCategory;
  badge?: string;
  accentHex: string;
  mediaKind: AnnouncementMediaKind;
  mediaUrl?: string;
  audioUrl?: string;
  durationSec: number;
  ctaLabel?: string;
  ctaAction: AnnouncementCtaAction;
  ctaUrl?: string;
  priority: number;
  active: boolean;
  startsAt?: string;
  endsAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementSystemSettings {
  enabled: boolean;
  initialDelaySec: number;
  intervalSec: number;
  defaultDurationSec: number;
  pauseOnHover: boolean;
}

export interface PublicAnnouncementsPayload {
  settings: AnnouncementSystemSettings;
  items: AnnouncementRecord[];
}

export const PRESET_ANNOUNCEMENT_MEDIA: Array<{
  label: string;
  mediaKind: AnnouncementMediaKind;
  url: string;
}> = [
  {
    label: "Hall CrazyPP",
    mediaKind: "image",
    url: "/assets/brand/hall_backdrop.jpg",
  },
  {
    label: "Máquina (Droide)",
    mediaKind: "image",
    url: "/assets/droide/droide_idle.jpg",
  },
  {
    label: "Sala 3D Club",
    mediaKind: "image",
    url: "/assets/club/club_preview.jpg",
  },
  {
    label: "Rival IA #1",
    mediaKind: "image",
    url: "/assets/rivals/avt_1.png",
  },
  {
    label: "Rival IA #2",
    mediaKind: "image",
    url: "/assets/rivals/avt_2.png",
  },
];
