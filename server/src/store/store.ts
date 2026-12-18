import { Redis, type Redis as RedisClient } from 'ioredis';

export interface StoredRoomRecord {
  code: string;
  mode: string;
  md: string;
  vis: string;
  members: number;
  updatedAt: number;
}

export interface ServerStore {
  setRoom(rec: StoredRoomRecord): Promise<void>;
  deleteRoom(code: string): Promise<void>;
  setTournament(id: string, data: unknown): Promise<void>;
  getTournament<T = unknown>(id: string): Promise<T | null>;
  listTournaments<T = unknown>(): Promise<T[]>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

export class MemoryStore implements ServerStore {
  private readonly rooms = new Map<string, StoredRoomRecord>();
  private readonly tournaments = new Map<string, unknown>();

  async setRoom(rec: StoredRoomRecord): Promise<void> {
    this.rooms.set(rec.code, rec);
  }

  async deleteRoom(code: string): Promise<void> {
    this.rooms.delete(code);
  }

  async setTournament(id: string, data: unknown): Promise<void> {
    this.tournaments.set(id, structuredClone(data));
  }

  async getTournament<T = unknown>(id: string): Promise<T | null> {
    const v = this.tournaments.get(id);
    return v ? (structuredClone(v) as T) : null;
  }

  async listTournaments<T = unknown>(): Promise<T[]> {
    return Array.from(this.tournaments.values()).map((v) => structuredClone(v) as T);
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {
    this.rooms.clear();
    this.tournaments.clear();
  }
}

export class RedisStore implements ServerStore {
  private readonly client: RedisClient;
  private readonly prefix = 'crazypp:';

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async setRoom(rec: StoredRoomRecord): Promise<void> {
    await this.client.set(`${this.prefix}room:${rec.code}`, JSON.stringify(rec), 'EX', 3600);
  }

  async deleteRoom(code: string): Promise<void> {
    await this.client.del(`${this.prefix}room:${code}`);
  }

  async setTournament(id: string, data: unknown): Promise<void> {
    await this.client.hset(`${this.prefix}tournaments`, id, JSON.stringify(data));
  }

  async getTournament<T = unknown>(id: string): Promise<T | null> {
    const raw = await this.client.hget(`${this.prefix}tournaments`, id);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async listTournaments<T = unknown>(): Promise<T[]> {
    const all = await this.client.hgetall(`${this.prefix}tournaments`);
    return (Object.values(all) as string[]).map((raw) => JSON.parse(raw) as T);
  }

  async ping(): Promise<boolean> {
    try {
      const r = await this.client.ping();
      return r === 'PONG';
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }
}

export async function createStore(redisUrl: string): Promise<ServerStore> {
  if (!redisUrl) return new MemoryStore();
  const rs = new RedisStore(redisUrl);
  await rs.connect();
  return rs;
}
