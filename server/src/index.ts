import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLegacy } from '../../shared/src/legacy.js';
import { createCampaignBridgeIfEnabled } from './campaignBridge.js';
import { loadConfig, type ServerConfig } from './config.js';
import { createHttpServer } from './http.js';
import { Logger } from './log.js';
import { Metrics } from './metrics.js';
import { RoomManager } from './rooms/roomManager.js';
import { SocialService } from './social/socialService.js';
import { createStore, type ServerStore } from './store/store.js';
import { TournamentService } from './tournament/service.js';
import { WsGateway } from './ws/gateway.js';

export interface StartedServer {
  cfg: ServerConfig;
  port: number;
  metrics: Metrics;
  roomManager: RoomManager;
  gateway: WsGateway;
  store: ServerStore;
  tournaments: TournamentService;
  social: SocialService;
  close: () => Promise<void>;
}

export async function startServer(overrides: Partial<ServerConfig> = {}): Promise<StartedServer> {
  const cfg = loadConfig(overrides);
  const log = new Logger(cfg.debug);
  const metrics = new Metrics();
  let ready = false;

  const legacy = await loadLegacy(cfg.legacyRoot ? { root: cfg.legacyRoot } : undefined);
  const store = await createStore(cfg.redisUrl);
  const tournaments = new TournamentService(store);
  const roomManager = new RoomManager(cfg, legacy, log, metrics, store, tournaments);
  const social = new SocialService(roomManager);
  const campaignBridge = await createCampaignBridgeIfEnabled(cfg, log);
  const gateway = new WsGateway(cfg, log, metrics, roomManager, campaignBridge);
  const httpServer = createHttpServer(cfg, metrics, roomManager, () => ready, store, tournaments, social);

  httpServer.on('upgrade', (req, socket, head) => {
    gateway.handleUpgrade(req, socket, head);
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(cfg.port, cfg.host, () => {
      httpServer.off('error', reject);
      resolve();
    });
  });

  const addr = httpServer.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : cfg.port;
  ready = true;

  // Bucle único del servidor con acumulador de paso fijo (TICK_RATE)
  const stepSec = 1 / cfg.tickRate;
  const stepMs = 1000 / cfg.tickRate;
  let lastMs = performance.now();
  let accMs = 0;
  let stopped = false;
  let tickerTimer: ReturnType<typeof setTimeout> | null = null;

  const loop = () => {
    if (stopped) return;
    const now = performance.now();
    const frameMs = Math.min(250, now - lastMs);
    lastMs = now;
    accMs += frameMs;

    const tickT0 = performance.now();
    let substeps = 0;
    while (accMs >= stepMs && substeps < 5) {
      roomManager.tickPhysicsAll(stepSec);
      accMs -= stepMs;
      substeps++;
    }
    if (substeps === 5 && accMs >= stepMs) {
      accMs = 0;
    }
    roomManager.tickNetworkAll(frameMs / 1000);
    const totalMs = performance.now() - tickT0;
    metrics.recordTickMs(substeps > 1 ? totalMs / substeps : totalMs);

    const elapsed = performance.now() - now;
    const waitMs = Math.max(1, Math.floor(stepMs - elapsed));
    tickerTimer = setTimeout(loop, waitMs);
  };
  tickerTimer = setTimeout(loop, Math.floor(stepMs));

  log.info('Servidor CrazyPP v2 iniciado', {
    host: cfg.host,
    port: actualPort,
    tickRate: cfg.tickRate,
    netSendHz: cfg.netSendHz,
    rtcPortRange: `${cfg.rtcPortMin}-${cfg.rtcPortMax}`,
  });

  const close = async () => {
    if (stopped) return;
    stopped = true;
    ready = false;
    if (tickerTimer) clearTimeout(tickerTimer);
    gateway.close();
    roomManager.disposeAll();
    campaignBridge?.stop();
    await store.close();
    metrics.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  };

  return { cfg, port: actualPort, metrics, roomManager, gateway, store, tournaments, social, close };
}

const isEntrypoint = (() => {
  try {
    const argvPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
    const selfPath = fileURLToPath(import.meta.url);
    return argvPath === selfPath;
  } catch {
    return false;
  }
})();

if (isEntrypoint) {
  startServer()
    .then((srv) => {
      const shutdown = async () => {
        await srv.close();
        process.exit(0);
      };
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    })
    .catch((err) => {
      process.stderr.write(`Error fatal al iniciar el servidor: ${(err as Error).stack || err}\n`);
      process.exit(1);
    });
}
