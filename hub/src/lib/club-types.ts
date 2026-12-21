export type ClubVisibility = "public" | "private" | "closed";
export type ClubRole = "owner" | "captain" | "recruiter" | "member";
export type ClubHallTheme =
  | "arena"
  | "dojo"
  | "neon"
  | "observatory"
  | "cabana"
  | "skyline";
export type ClubCrestIcon = "shield" | "flame" | "crown" | "zap" | "trophy" | "star";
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
  onlineCount: number;
  viewerRole?: ClubRole;
}

export interface ClubDetail {
  club: ClubRecord;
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
}> = [
  { id: "arena", label: "Arena Pro", bgHex: "#08142b", floorHex: "#102850" },
  { id: "neon", label: "Arcade Neón", bgHex: "#120826", floorHex: "#241145" },
  { id: "dojo", label: "Dojo Zen", bgHex: "#1b140d", floorHex: "#312214" },
  { id: "observatory", label: "Observatorio", bgHex: "#061626", floorHex: "#0d2b45" },
  { id: "cabana", label: "Cabaña", bgHex: "#1c130c", floorHex: "#2e1f14" },
  { id: "skyline", label: "Rascacielos", bgHex: "#0a1020", floorHex: "#162440" },
];
