import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export interface SqliteStatementLike {
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Array<Record<string, unknown>>;
}

export interface SqliteDatabaseLike {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatementLike;
  close(): void;
}

const require = createRequire(import.meta.url);

export function openCampaignSqliteDb(
  dbPath: string = ':memory:',
  opts?: { applyMigration?: boolean; migrationPath?: string },
): SqliteDatabaseLike {
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (filename: string) => SqliteDatabaseLike;
  };
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  if (opts?.applyMigration !== false) {
    const besideModule = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../db/migrations/2026_v1_2_campaign.sql',
    );
    const migPath =
      opts?.migrationPath ??
      (fs.existsSync(besideModule)
        ? besideModule
        : path.join(process.cwd(), 'db', 'migrations', '2026_v1_2_campaign.sql'));
    const sql = fs.readFileSync(migPath, 'utf8');
    db.exec(sql);
  }
  return db;
}
