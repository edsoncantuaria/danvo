import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const dbPath = process.env.DANVO_DB ?? "data/danvo.db";
if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'free', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reset_tokens (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id), name TEXT NOT NULL,
  cnpj TEXT NOT NULL DEFAULT '', logo_mime TEXT, logo BLOB, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id),
  owner_id INTEGER NOT NULL, chave TEXT NOT NULL, numero TEXT NOT NULL, serie TEXT NOT NULL,
  issued_at TEXT NOT NULL, status TEXT NOT NULL, emit_name TEXT NOT NULL, emit_doc TEXT NOT NULL,
  dest_name TEXT NOT NULL, dest_doc TEXT NOT NULL, total_cents INTEGER NOT NULL,
  data_json TEXT NOT NULL, xml TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(company_id, chave));
CREATE INDEX IF NOT EXISTS idx_notes_company ON notes(company_id, issued_at);
CREATE TABLE IF NOT EXISTS note_events (
  id INTEGER PRIMARY KEY, note_id INTEGER REFERENCES notes(id), company_id INTEGER NOT NULL,
  chave TEXT NOT NULL, type TEXT NOT NULL, type_name TEXT NOT NULL, protocol TEXT NOT NULL,
  at TEXT NOT NULL, reason TEXT NOT NULL, correction TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), plan TEXT NOT NULL,
  status TEXT NOT NULL, provider TEXT NOT NULL, provider_ref TEXT,
  installments INTEGER NOT NULL DEFAULT 1, total_cents INTEGER NOT NULL,
  paid_cents INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
`);

try { db.exec("ALTER TABLE notes ADD COLUMN deleted_at TEXT"); } catch { /* coluna já existe */ }

export interface UserRow { id: number; name: string; email: string; pass_hash: string; plan: string; created_at: string }
export interface CompanyRow { id: number; owner_id: number; name: string; cnpj: string; logo_mime: string | null; logo: Uint8Array | null; created_at: string }
export interface NoteRow {
  id: number; company_id: number; owner_id: number; chave: string; numero: string; serie: string;
  issued_at: string; status: string; emit_name: string; emit_doc: string; dest_name: string;
  dest_doc: string; total_cents: number; data_json: string; xml: string; created_at: string; deleted_at: string | null;
}
export interface EventRow {
  id: number; note_id: number | null; company_id: number; chave: string; type: string;
  type_name: string; protocol: string; at: string; reason: string; correction: string; created_at: string;
}
export interface SubscriptionRow {
  id: number; user_id: number; plan: string; status: string; provider: string;
  provider_ref: string | null; installments: number; total_cents: number; paid_cents: number; created_at: string;
}

export function one<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}
export function all<T>(sql: string, ...params: (string | number | null)[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}
export function run(sql: string, ...params: (string | number | null | Uint8Array)[]): number {
  const r = db.prepare(sql).run(...params);
  return Number(r.lastInsertRowid);
}
export const nowIso = (): string => new Date().toISOString();
