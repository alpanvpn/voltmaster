import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import fs from 'fs';
import path from 'path';
import * as schema from './schema.ts';

const dbPath = path.resolve(process.env.DATABASE_PATH || './data/voltmaster.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

export const db = drizzle(sqlite, { schema });

export function ensureTables(): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS masters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL DEFAULT '',
      specialty TEXT NOT NULL DEFAULT 'electrician',
      messenger_contact TEXT NOT NULL DEFAULT '',
      access_code_hash TEXT NOT NULL,
      subscription_until TEXT,
      free_objects_limit INTEGER NOT NULL DEFAULT 2,
      is_blocked INTEGER NOT NULL DEFAULT 0,
      feature_offers_enabled INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS objects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      master_id INTEGER NOT NULL REFERENCES masters(id) ON DELETE CASCADE,
      short_slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      work_type TEXT NOT NULL DEFAULT 'electrician',
      address TEXT NOT NULL,
      client_name TEXT NOT NULL DEFAULT '',
      client_phone TEXT NOT NULL DEFAULT '',
      completed_at TEXT NOT NULL,
      show_materials INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      panel_schema_json TEXT NOT NULL DEFAULT '',
      qr_style_json TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_objects_master_id ON objects(master_id);
    CREATE INDEX IF NOT EXISTS idx_objects_short_slug ON objects(short_slug);

    CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      object_id INTEGER NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'photo',
      url TEXT NOT NULL,
      storage_key TEXT NOT NULL,
      room_tag TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      annotations_json TEXT NOT NULL DEFAULT '[]',
      video_external_url TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT '',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_media_object_id ON media(object_id);

    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      object_id INTEGER NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'шт',
      unit_price REAL NOT NULL DEFAULT 0,
      total_price REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_materials_object_id ON materials(object_id);

    CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      object_id INTEGER NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
      store_name TEXT NOT NULL,
      receipt_number TEXT NOT NULL DEFAULT '',
      receipt_date TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      comment TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      storage_key TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_receipts_object_id ON receipts(object_id);

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      specialty TEXT NOT NULL DEFAULT 'electrician',
      messenger TEXT NOT NULL DEFAULT '',
      comment TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      owner_master_id INTEGER NOT NULL REFERENCES masters(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      master_id INTEGER NOT NULL REFERENCES masters(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'installer',
      joined_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      promo_code TEXT NOT NULL DEFAULT '',
      partner_url TEXT NOT NULL DEFAULT '',
      discount_label TEXT NOT NULL DEFAULT '',
      specialty_filter TEXT NOT NULL DEFAULT 'all',
      city_filter TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Safe idempotent column migrations for pre-existing local SQLite databases
  const safeAlter = (sql: string) => {
    try {
      sqlite.exec(sql);
    } catch {
      // Column already exists
    }
  };
  safeAlter(`ALTER TABLE objects ADD COLUMN panel_schema_json TEXT NOT NULL DEFAULT ''`);
  safeAlter(`ALTER TABLE objects ADD COLUMN qr_style_json TEXT NOT NULL DEFAULT ''`);
}
