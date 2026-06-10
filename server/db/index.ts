import Database from 'better-sqlite3';
import { drizzle as drizzleSQLite } from 'drizzle-orm/better-sqlite3';
import { drizzle as drizzlePG } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as sqliteSchema from './schema-sqlite.js';
import * as pgSchema from './schema-pg.js';
import path from 'path';
import { mkdirSync } from 'fs';

export type DbType = ReturnType<typeof drizzleSQLite> | ReturnType<typeof drizzlePG>;

let _db: DbType | undefined;

export function getDb(): DbType {
  if (_db) return _db;

  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl && (databaseUrl.startsWith('postgresql://') || databaseUrl.startsWith('postgres://'))) {
    // PostgreSQL / Supabase mode
    const client = postgres(databaseUrl, { ssl: 'require' });
    _db = drizzlePG(client, { schema: pgSchema });
    console.log('[db] Connected to PostgreSQL (Supabase)');
    return _db;
  }

  // SQLite mode (local development)
  const dataDir = path.resolve(process.cwd(), 'data');
  mkdirSync(dataDir, { recursive: true });
  const sqlite = new Database(path.join(dataDir, 'worldcup.sqlite'));
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  _db = drizzleSQLite(sqlite, { schema: sqliteSchema });
  console.log('[db] Connected to SQLite (local)');
  return _db;
}

export function isPostgres(): boolean {
  const url = process.env.DATABASE_URL ?? '';
  return url.startsWith('postgresql://') || url.startsWith('postgres://');
}

export { isPostgres as isPg };
