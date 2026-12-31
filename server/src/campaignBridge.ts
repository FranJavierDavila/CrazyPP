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

export interface ResolvedCampaignPaths {
  entryPath: string;
  campaignRoot: string;
  configDir: string;
  migrationPath: string;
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
  CampaignService: new (opts: {
    dbPath?: string;
    configDir?: string;
    migrationPath?: string;
    tickIntervalMs?: number;
  }) => DynamicCampaignServiceInstance;
}

/**
 * Resolves Campaign v1.2.0 entry, configDir, and SQL migration path independent
 * of process.cwd() and whether server/ runs from src/ (tsx) or dist/ (compiled JS).
 */
export function resolveCampaignPaths(
  envRoot: string | undefined = process.env.CAMPAIGN_V1_2_ROOT,
): ResolvedCampaignPaths | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates: string[] = [];
  if (envRoot && envRoot.trim().length > 0) {
    candidates.push(path.resolve(envRoot.trim(), 'src/campaign/server/campaignService.ts'));
  }
  candidates.push(
    path.resolve(here, '../../src/campaign/server/campaignService.ts'),
    path.resolve(here, '../../../../src/campaign/server/campaignService.ts'),
    path.resolve(process.cwd(), 'src/campaign/server/campaignService.ts'),
    path.resolve(process.cwd(), '../src/campaign/server/campaignService.ts'),
  );
  for (const entryPath of candidates) {
    if (fs.existsSync(entryPath)) {
      const campaignRoot = path.resolve(path.dirname(entryPath), '../../..');
      return {
        entryPath,
        campaignRoot,
        configDir: path.join(campaignRoot, 'config', 'campaign', 'v1.2.0'),
        migrationPath: path.join(campaignRoot, 'db', 'migrations', '2026_v1_2_campaign.sql'),
      };
    }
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

  const paths = resolveCampaignPaths();
  if (!paths) {
    log.warn('CAMPAIGN_V1_2_ENABLED=true pero no se encontró campaignService.ts');
    return null;
  }

  try {
    const mod = (await import(pathToFileURL(paths.entryPath).href)) as DynamicCampaignModule;
    const service = new mod.CampaignService({
      dbPath: cfg.campaignDbPath || ':memory:',
      configDir: paths.configDir,
      migrationPath: paths.migrationPath,
      tickIntervalMs: 1000,
    }).start();

    log.info('Campaign v1.2.0 habilitado por feature flag', {
      dbPath: cfg.campaignDbPath || ':memory:',
      campaignRoot: paths.campaignRoot,
    });

    let stopped = false;
    return {
      handleRawMessage: (clientId, raw) =>
        stopped ? [] : service.wsHandlers.handleRawMessage(clientId, raw),
      handleDisconnect: (clientId) =>
        stopped ? [] : service.wsHandlers.handleClientDisconnect(clientId),
      stop: () => {
        if (stopped) return;
        stopped = true;
        service.stop();
      },
    };
  } catch (err) {
    log.warn('No se pudo cargar Campaign v1.2.0 (se mantiene desactivado)', {
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
