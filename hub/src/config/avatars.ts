export const AVAILABLE_AVATARS = [
  { id: "none", label: "Sin avatar", image: null },
  { id: "maquina", label: "Máquina", image: "/assets/rivals/avt_maquina.png" },
  { id: "clown", label: "Clown", image: "/assets/rivals/avt_clown.png" },
  { id: "wizard", label: "Wizard", image: "/assets/rivals/avt_wizard.png" },
  { id: "forajido", label: "Forajido", image: "/assets/rivals/avt_forajido.png" },
  { id: "astro", label: "Astro", image: "/assets/rivals/avt_astro.png" },
  { id: "zombi", label: "Zombi", image: "/assets/rivals/avt_zombi.png" },
] as const;

export interface PrivacySettings {
  profilePublic: boolean;
  showStats: boolean;
  showActivity: boolean;
  showClub: boolean;
  allowInvites: boolean;
  blockedHandles: string[];
}

export interface PlayerProfile {
  accountId: string;
  handle: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  countryIso2: string;
  privacy: PrivacySettings;
  updatedAt: string;
}
