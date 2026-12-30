import type { IceServerConfig } from '../../shared/src/lobby.js';

export interface ServerConfig {
  host: string;
  port: number;
  tickRate: number;
  netSendHz: number;
  snapHz: number;
  spectatorHz: number;
  allowedOrigins: string[];
  publicUrl: string;
  rtcPortMin: number;
  rtcPortMax: number;
  rtcUdpMux: boolean;
  stunUrls: string[];
  turnUrls: string[];
  turnUsername: string;
  turnCredential: string;
  redisUrl: string;
  adminToken: string;
  reconnectGraceS: number;
  tournamentGraceS: number;
  hitPosTolM: number;
  hitMaxRewindMs: number;
  handoffTolM: number;
  maxRooms: number;
  debug: boolean;
  legacyRoot: string;
  campaignV12Enabled: boolean;
  campaignDbPath: string;
}

function intEnv(name: string, def: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return def;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function floatEnv(name: string, def: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return def;
  const n = Number(raw);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function csvEnv(name: string, def: string[]): string[] {
  const raw = process.env[name];
  if (raw === undefined) return def;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const cfg: ServerConfig = {
    host: process.env.HOST || '0.0.0.0',
    port: intEnv('PORT', 2567, 0, 65535),
    tickRate: intEnv('TICK_RATE', 120, 60, 120),
    netSendHz: intEnv('NET_SEND_HZ', 60, 20, 120),
    snapHz: intEnv('SNAP_HZ', 30, 10, 60),
    spectatorHz: intEnv('SPECTATOR_HZ', 20, 5, 60),
    allowedOrigins: csvEnv('ALLOWED_ORIGINS', []),
    publicUrl: process.env.PUBLIC_URL || '',
    rtcPortMin: intEnv('RTC_PORT_MIN', 40000, 1024, 65535),
    rtcPortMax: intEnv('RTC_PORT_MAX', 40100, 1024, 65535),
    rtcUdpMux: process.env.RTC_UDP_MUX === 'true' || process.env.RTC_UDP_MUX === '1',
    stunUrls: csvEnv('STUN_URLS', ['stun:stun.l.google.com:19302']),
    turnUrls: csvEnv('TURN_URLS', []),
    turnUsername: process.env.TURN_USERNAME || '',
    turnCredential: process.env.TURN_CREDENTIAL || '',
    redisUrl: process.env.REDIS_URL || '',
    adminToken: process.env.ADMIN_TOKEN || '',
    reconnectGraceS: intEnv('RECONNECT_GRACE_S', 30, 5, 300),
    tournamentGraceS: intEnv('TOURNAMENT_GRACE_S', 60, 10, 600),
    hitPosTolM: floatEnv('HIT_POS_TOL_M', 0.55, 0.05, 1.5),
    hitMaxRewindMs: intEnv('HIT_MAX_REWIND_MS', 400, 50, 500),
    handoffTolM: floatEnv('HANDOFF_TOL_M', 0.08, 0.01, 0.5),
    maxRooms: intEnv('MAX_ROOMS', 2000, 1, 50000),
    debug: process.env.DEBUG === 'true' || process.env.DEBUG === '1',
    legacyRoot: process.env.LEGACY_ROOT || '',
    campaignV12Enabled: process.env.CAMPAIGN_V1_2_ENABLED === 'true' || process.env.CAMPAIGN_V1_2_ENABLED === '1',
    campaignDbPath: process.env.CAMPAIGN_V1_2_DB_PATH || '',
    ...overrides,
  };
  if (cfg.rtcPortMax < cfg.rtcPortMin) {
    cfg.rtcPortMax = cfg.rtcPortMin;
  }
  return cfg;
}

export function buildIceServers(cfg: ServerConfig): IceServerConfig[] {
  const list: IceServerConfig[] = [];
  if (cfg.stunUrls.length > 0) {
    list.push({ urls: cfg.stunUrls });
  }
  if (cfg.turnUrls.length > 0) {
    list.push({
      urls: cfg.turnUrls,
      ...(cfg.turnUsername ? { username: cfg.turnUsername } : {}),
      ...(cfg.turnCredential ? { credential: cfg.turnCredential } : {}),
    });
  }
  return list;
}
