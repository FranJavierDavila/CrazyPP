/**
 * Constantes compartidas entre servidor autoritativo, cliente WebXR y bots de carga.
 */

export const TABLE_TOP_Y = 0.76;
export const TABLE_CZ = -1.6;
export const MIRROR_Z = -3.2; // 2 * TABLE_CZ

export type RoomMode = '1v1' | '2v2' | 'team';
export type MatchVariant = 'match' | 'duelos';
export type RoomVisibility = 'pub' | 'pri';
export type MemberRole = 'active_player' | 'bench' | 'spectator';
export type TeamSide = 'A' | 'B';
export type TeamRotationPolicy = 'relay' | 'sequence';

export const MAX_ROOM_MEMBERS = 10;

// Mismo alfabeto y longitud que NetLink (sin caracteres ambiguos 0/O/1/I/L)
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;

export const LOBBY_PROTO = 1;

export const WS_BIN_CHANNEL = {
  PPNET: 0x01,
  EXT: 0x02,
} as const;

export const MAX_NAME_LEN = 12;
export const MAX_CHAT_LEN = 200;
export const MAX_SKIN_LEN = 24;
export const MAX_WS_PAYLOAD = 65536;

export const ROLE_CODE: Record<MemberRole, number> = {
  active_player: 0,
  bench: 1,
  spectator: 2,
};

export const CODE_TO_ROLE: Record<number, MemberRole> = {
  0: 'active_player',
  1: 'bench',
  2: 'spectator',
};
