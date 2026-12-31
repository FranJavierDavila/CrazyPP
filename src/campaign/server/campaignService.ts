import { loadCampaignConfig, type CampaignConfigBundle } from '../configLoader.ts';
import type { CampaignServerEvent } from '../sharedTypes.ts';
import { openCampaignSqliteDb, type SqliteDatabaseLike } from '../sqliteTypes.ts';
import { CampaignScheduler } from './campaignScheduler.ts';
import { CampaignWsHandlers } from './campaignWsHandlers.ts';

export interface CampaignServiceOptions {
  dbPath?: string;
  configDir?: string;
  migrationPath?: string;
  tickIntervalMs?: number;
  clock?: () => Date;
  onBroadcast?: (siegeId: string, event: CampaignServerEvent) => void;
}

/**
 * Facade managing the Campaign of Clubs v1.2.0 SQLite DB, WS handlers, and scheduler lifecycle.
 */
export class CampaignService {
  private readonly opts: CampaignServiceOptions;
  private readonly clock: () => Date;
  private dbInstance: SqliteDatabaseLike | null = null;
  private configInstance: CampaignConfigBundle | null = null;
  private wsHandlersInstance: CampaignWsHandlers | null = null;
  private schedulerInstance: CampaignScheduler | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor(opts: CampaignServiceOptions = {}) {
    this.opts = opts;
    this.clock = opts.clock ?? (() => new Date());
  }

  start(): this {
    if (this.dbInstance) return this;
    const db = openCampaignSqliteDb(this.opts.dbPath ?? ':memory:', {
      applyMigration: true,
      migrationPath: this.opts.migrationPath,
    });
    const config = loadCampaignConfig(this.opts.configDir);
    const wsHandlers = new CampaignWsHandlers({
      db,
      clock: this.clock,
      onBroadcast: this.opts.onBroadcast,
    });
    const scheduler = new CampaignScheduler({
      config,
      onBroadcast: this.opts.onBroadcast,
    });

    this.dbInstance = db;
    this.configInstance = config;
    this.wsHandlersInstance = wsHandlers;
    this.schedulerInstance = scheduler;

    const intervalMs = this.opts.tickIntervalMs ?? 0;
    if (intervalMs > 0) {
      this.tickTimer = setInterval(() => {
        this.tick();
      }, intervalMs);
      if (typeof this.tickTimer.unref === 'function') {
        this.tickTimer.unref();
      }
    }
    return this;
  }

  stop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.dbInstance) {
      try {
        this.dbInstance.close();
      } catch {
        /* already closed */
      }
      this.dbInstance = null;
    }
    this.wsHandlersInstance = null;
    this.schedulerInstance = null;
    this.configInstance = null;
  }

  get db(): SqliteDatabaseLike {
    if (!this.dbInstance) throw new Error('CampaignService not started');
    return this.dbInstance;
  }

  get config(): CampaignConfigBundle {
    if (!this.configInstance) throw new Error('CampaignService not started');
    return this.configInstance;
  }

  get wsHandlers(): CampaignWsHandlers {
    if (!this.wsHandlersInstance) throw new Error('CampaignService not started');
    return this.wsHandlersInstance;
  }

  get scheduler(): CampaignScheduler {
    if (!this.schedulerInstance) throw new Error('CampaignService not started');
    return this.schedulerInstance;
  }

  tick(nowUtc?: string): { lockEvents: CampaignServerEvent[]; closedSieges: number } {
    const tsUtc = nowUtc ?? this.clock().toISOString();
    const lockEvents = this.wsHandlers.tickLocks(tsUtc);
    const closed = this.scheduler.closeDueSieges(this.db, tsUtc);
    return { lockEvents, closedSieges: closed.length };
  }
}
