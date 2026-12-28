export const CLUB_MAX_MEMBERS = 10;

export type ClubVisibility = "public" | "private" | "closed";
export type ClubRole = "owner" | "captain" | "recruiter" | "member";
export type ClubDivision = 1 | 2 | 3 | 4 | 5;
export type ClubHallTheme =
  | "club_classic"
  | "arena"
  | "dojo"
  | "neon"
  | "observatory"
  | "cabana"
  | "skyline";

export const CLUB_INSIGNIA_IDS = [
  "club1",
  "club2",
  "club3",
  "club4",
  "club5",
  "club6",
  "club7",
  "club8",
  "club9",
  "club10",
  "club11",
  "club12",
  "club13",
  "club14",
  "club15",
  "club16",
] as const;

export type ClubInsigniaId = (typeof CLUB_INSIGNIA_IDS)[number];

export type ClubCrestIcon =
  | ClubInsigniaId
  | "shield"
  | "flame"
  | "crown"
  | "zap"
  | "trophy"
  | "star";

const LEGACY_CREST_MAP: Record<string, ClubInsigniaId> = {
  shield: "club1",
  flame: "club3",
  crown: "club1",
  zap: "club5",
  trophy: "club4",
  star: "club2",
};

export function resolveClubInsigniaId(crestIcon?: string): ClubInsigniaId {
  if (!crestIcon) return "club1";
  const clean = crestIcon.trim().toLowerCase();
  if ((CLUB_INSIGNIA_IDS as readonly string[]).includes(clean)) {
    return clean as ClubInsigniaId;
  }
  return LEGACY_CREST_MAP[clean] ?? "club1";
}

export function resolveClubDivision(division?: number): ClubDivision {
  const n = Math.round(Number(division));
  if (n >= 1 && n <= 5) return n as ClubDivision;
  return 5;
}

export const CLUB_DIVISIONS: ReadonlyArray<{
  division: ClubDivision;
  labelEs: string;
  labelEn: string;
  frameUrl: string;
  accentHex: string;
}> = [
  {
    division: 5,
    labelEs: "División 5",
    labelEn: "Division 5",
    frameUrl: "/assets/clubs/divisions/Division5.png",
    accentHex: "#d97736",
  },
  {
    division: 4,
    labelEs: "División 4",
    labelEn: "Division 4",
    frameUrl: "/assets/clubs/divisions/Division4.png",
    accentHex: "#94a3b8",
  },
  {
    division: 3,
    labelEs: "División 3",
    labelEn: "Division 3",
    frameUrl: "/assets/clubs/divisions/Division3.png",
    accentHex: "#f59e0b",
  },
  {
    division: 2,
    labelEs: "División 2",
    labelEn: "Division 2",
    frameUrl: "/assets/clubs/divisions/Division2.png",
    accentHex: "#38bdf8",
  },
  {
    division: 1,
    labelEs: "División 1",
    labelEn: "Division 1",
    frameUrl: "/assets/clubs/divisions/Division1.png",
    accentHex: "#c026d3",
  },
] as const;

export function getClubDivisionMeta(division?: number) {
  const d = resolveClubDivision(division);
  return CLUB_DIVISIONS.find((x) => x.division === d) ?? CLUB_DIVISIONS[0];
}

export const CLUB_LANGUAGES: ReadonlyArray<{
  code: string;
  labelEs: string;
  labelEn: string;
}> = [
  { code: "", labelEs: "Cualquier idioma", labelEn: "Any language" },
  { code: "es", labelEs: "Español", labelEn: "Spanish" },
  { code: "en", labelEs: "English", labelEn: "English" },
  { code: "fr", labelEs: "Français", labelEn: "French" },
  { code: "de", labelEs: "Deutsch", labelEn: "German" },
  { code: "pt", labelEs: "Português", labelEn: "Portuguese" },
  { code: "it", labelEs: "Italiano", labelEn: "Italian" },
] as const;

export function getClubLanguageLabel(code?: string, lang: "es" | "en" = "es"): string {
  const clean = (code ?? "").trim().toLowerCase();
  const found = CLUB_LANGUAGES.find((l) => l.code === clean);
  if (!found) return clean ? clean.toUpperCase() : "";
  return lang === "en" ? found.labelEn : found.labelEs;
}

export type ChatChannel = "general" | "announcements";
export type ClientSource = "web" | "vr";
export type PresenceStatus = "hub" | "vr" | "spectating";

export interface ClubRecord {
  id: string;
  slug: string;
  name: string;
  tag: string;
  motto: string;
  description: string;
  crestIcon: ClubCrestIcon;
  primaryColor: string;
  accentColor: string;
  hallTheme: ClubHallTheme;
  visibility: ClubVisibility;
  language: string;
  minLevel: number;
  division: ClubDivision;
  maxMembers: number;
  seasonPoints?: number;
  ownerAccountId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClubMember {
  id: string;
  clubId: string;
  accountId: string;
  handle: string;
  displayName: string;
  role: ClubRole;
  joinedAt: string;
  mutedUntil?: string;
}

export interface ClubJoinRequest {
  id: string;
  clubId: string;
  accountId: string;
  handle: string;
  displayName: string;
  message?: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedBy?: string;
}

export interface ClubInvitation {
  id: string;
  clubId: string;
  code: string;
  createdByAccountId: string;
  maxUses: number;
  uses: number;
  expiresAt: string;
  requiresApproval: boolean;
  revokedAt?: string;
  createdAt: string;
}

export interface ClubMessage {
  id: string;
  clubId: string;
  channel: ChatChannel;
  authorAccountId: string;
  authorHandle: string;
  authorDisplayName: string;
  authorRole: ClubRole;
  clientSource: ClientSource;
  text: string;
  createdAt: string;
  deletedAt?: string;
  deletedBy?: string;
}

export interface ClubActivityEvent {
  id: string;
  clubId: string;
  type:
    | "club_created"
    | "member_joined"
    | "role_changed"
    | "invitation_used"
    | "news_posted"
    | "challenge_created";
  actorHandle: string;
  summary: string;
  createdAt: string;
}

export interface ClubNewsItem {
  id: string;
  clubId: string;
  kind: "news" | "challenge" | "event";
  title: string;
  body: string;
  authorHandle: string;
  createdAt: string;
}

export interface PresenceRecord {
  accountId: string;
  handle: string;
  displayName: string;
  status: PresenceStatus;
  clubId?: string;
  lastSeenAt: string;
}

export interface ClubNotification {
  id: string;
  accountId: string;
  type:
    | "club_invite"
    | "join_request"
    | "join_approved"
    | "new_member"
    | "club_news"
    | "moderation";
  title: string;
  body: string;
  href?: string;
  readAt?: string;
  createdAt: string;
}

export interface ModerationReportRecord {
  id: string;
  clubId: string;
  clubName: string;
  messageId: string;
  messageExcerpt: string;
  reporterAccountId: string;
  reporterHandle: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
}

export interface ClubSummary extends ClubRecord {
  memberCount: number;
  maxMembers: number;
  onlineCount: number;
  division: ClubDivision;
  ranking: number;
  seasonPoints: number;
  viewerRole?: ClubRole;
}

export interface ClubDetail {
  club: ClubRecord;
  ranking: number;
  viewerRole?: ClubRole;
  members: ClubMember[];
  presence: PresenceRecord[];
  activity: ClubActivityEvent[];
  news: ClubNewsItem[];
  pendingRequests: ClubJoinRequest[];
  invitations: ClubInvitation[];
}

export const CLUB_HALL_THEMES: Array<{
  id: ClubHallTheme;
  label: string;
  bgHex: string;
  floorHex: string;
  modelPath?: string;
}> = [
  {
    id: "club_classic",
    label: "Club Principal (club.glb)",
    bgHex: "#0a1324",
    floorHex: "#152540",
    modelPath: "/assets/club/CLUB.glb",
  },
];

export const CLUB_HALL_THEME_LOOKUP: Record<
  ClubHallTheme,
  { label: string; bgHex: string; floorHex: string }
> = {
  club_classic: {
    label: "Club Principal (club.glb)",
    bgHex: "#0a1324",
    floorHex: "#152540",
  },
  arena: { label: "Arena Pro", bgHex: "#08142b", floorHex: "#102850" },
  neon: { label: "Arcade Neón", bgHex: "#120826", floorHex: "#241145" },
  dojo: { label: "Dojo Zen", bgHex: "#1b140d", floorHex: "#312214" },
  observatory: { label: "Observatorio", bgHex: "#061626", floorHex: "#0d2b45" },
  cabana: { label: "Cabaña", bgHex: "#1c130c", floorHex: "#2e1f14" },
  skyline: { label: "Rascacielos", bgHex: "#0a1020", floorHex: "#162440" },
};
