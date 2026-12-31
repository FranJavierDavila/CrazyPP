import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const keep = process.argv.includes('--keep');
const argDb = process.argv.find((a) => a.startsWith('--db='));
const useTmp = argDb
  ? path.resolve(argDb.slice('--db='.length))
  : path.join(os.tmpdir(), `crazypp_campaign_test_${process.pid}_${Date.now()}.db`);

// Refuse touching the main repo dev database
if (/dev\.db$/i.test(path.basename(useTmp)) || path.basename(useTmp).toLowerCase() === 'database.db') {
  throw new Error(`Refusing to migrate development database: ${useTmp}`);
}

const sqlPath = path.join(process.cwd(), 'db', 'migrations', '2026_v1_2_campaign.sql');
const sql = fs.readFileSync(sqlPath, 'utf8');

let db;
try {
  db = new DatabaseSync(useTmp);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  // Run 1
  db.exec(sql);
  console.log('[SQLITE MIGRATION RUN 1] PASS');

  // Run 2 (idempotency verification)
  db.exec(sql);
  console.log('[SQLITE MIGRATION RUN 2] PASS (idempotent)');

  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'campaign_%' ORDER BY name ASC")
    .all()
    .map((r) => r.name);
  console.log(`[SCHEMA TABLES] count=${tables.length} tables=${tables.join(',')}`);
  if (tables.length !== 9) {
    throw new Error(`Expected 9 campaign_% tables, found ${tables.length}`);
  }

  const triggers = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'trg_campaign_%' ORDER BY name ASC")
    .all()
    .map((r) => r.name);
  console.log(`[TRIGGERS] count=${triggers.length} names=${triggers.join(',')}`);

  const indexes = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE '%campaign_%' ORDER BY name ASC")
    .all()
    .map((r) => r.name);
  console.log(`[INDEXES] count=${indexes.length} names=${indexes.join(',')}`);
  console.log('SQLITE_MIGRATION_IDEMPOTENCY_OK');
} finally {
  if (db) {
    try { db.close(); } catch { /* ignore */ }
  }
  if (!keep) {
    for (const suffix of ['', '-wal', '-shm']) {
      const p = useTmp + suffix;
      if (fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch { /* ignore */ }
      }
    }
  }
}
