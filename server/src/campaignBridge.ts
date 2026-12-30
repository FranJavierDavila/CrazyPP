import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { ServerConfig } from './config.js';
import type { Logger } from './log.js';

export interface CampaignWsBridge {
  handleRawMessage(clientId: string, raw: string): unknown[];
  handleDisconnect(clientId: string): unknown[];
  stop(): void;
}

interface DynamicCampaignServiceInstance {
  start(): DynamicCampaignServiceInstance;
  stop(): void;
  wsHandlers: {
    handleRawMessage(clientId: string, raw: string): unknown[];
    handleClientDisconnect(clientId: string): unknown[];
  };
}

interface DynamicCampaignModule {
  CampaignService: new (opts: { dbPath?: string; tickIntervalMs?: number }) => DynamicCampaignServiceInstance;
}

function resolveCampaignServicePath(): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, '../../src/campaign/server/campaignService.ts'),
    path.resolve(here, '../../../../src/campaign/server/campaignService.ts'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Loads Campaign of Clubs v1.2.0 dynamically ONLY when CAMPAIGN_V1_2_ENABLED=true.
 * Uses dynamic pathToFileURL import to stay decoupled from server/tsconfig.json NodeNext (Audit A12).
 */
export async function createCampaignBridgeIfEnabled(
  cfg: ServerConfig,
  log: Logger,
): Promise<CampaignWsBridge | null> {
  if (!cfg.campaignV12Enabled) return null;

  const entryPath = resolveCampaignServicePath();
  if (!entryPath) {
    log.warn('CAMPAIGN_V1_2_ENABLED=true pero no se encontró campaignService.ts');
    return null;
  }

  try {
    const mod = (await import(pathToFileURL(entryPath).href)) as DynamicCampaignModule;
    const service = new mod.CampaignService({
      dbPath: cfg.campaignDbPath || ':memory:',
      tickIntervalMs: 1000,
    }).start();

    log.info('Campaign v1.2.0 habilitado por feature flag', {
      dbPath: cfg.campaignDbPath || ':memory:',
    });

    return {
      handleRawMessage: (clientId, raw) => service.wsHandlers.handleRawMessage(clientId, raw),
      handleDisconnect: (clientId) => service.wsHandlers.handleClientDisconnect(clientId),
      stop: () => service.stop(),
    };
  } catch (err) {
    log.warn('No se pudo cargar Campaign v1.2.0 (se mantiene desactivado)', {
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
