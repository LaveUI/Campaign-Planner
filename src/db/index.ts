import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type AppDB = LibSQLDatabase<typeof schema>;

interface DbState {
  client: Client;
  db: AppDB;
  url: string;
  initPromise: Promise<void> | null;
}

const globalForDb = globalThis as unknown as { __edmoDbState?: DbState };

function resolveDbUrl(): string {
  const url = process.env.DATABASE_URL || "file:./data/edmo.db";
  if (url.startsWith("file:") && url !== "file::memory:") {
    const filePath = url.slice("file:".length);
    const dir = path.dirname(path.resolve(process.cwd(), filePath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  return url;
}

function createState(): DbState {
  const url = resolveDbUrl();
  const client = createClient({
    url,
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });
  const db = drizzle(client, { schema });
  return { client, db, url, initPromise: null };
}

export function getDbState(): DbState {
  const currentUrl = process.env.DATABASE_URL || "file:./data/edmo.db";
  if (!globalForDb.__edmoDbState || globalForDb.__edmoDbState.url !== currentUrl) {
    globalForDb.__edmoDbState = createState();
  }
  return globalForDb.__edmoDbState;
}

export function getDb(): AppDB {
  return getDbState().db;
}

/**
 * Ensures tables exist and default fictional Connected University users
 * are seeded. Safe to call repeatedly across cold starts or fresh clones.
 */
export async function ensureDbReady(): Promise<AppDB> {
  const state = getDbState();
  if (!state.initPromise) {
    state.initPromise = initializeSchemaAndUsers(state.client).catch((err) => {
      state.initPromise = null;
      throw err;
    });
  }
  await state.initPromise;
  return state.db;
}

export const DEMO_USERS = [
  {
    id: "user-marketing-1",
    email: "maya.chen@example.edu",
    name: "Maya Chen",
    role: "marketing" as const,
  },
  {
    id: "user-admissions-1",
    email: "alex.rivera@example.edu",
    name: "Alex Rivera",
    role: "admissions_advisor" as const,
  },
];

async function initializeSchemaAndUsers(client: Client): Promise<void> {
  await client.batch(
    [
      "PRAGMA foreign_keys = ON;",
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        role TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        event_type TEXT NOT NULL,
        program TEXT NOT NULL,
        event_date_time TEXT NOT NULL,
        audience TEXT NOT NULL,
        registration_goal INTEGER NOT NULL,
        paid_budget REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'brief_draft',
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        launched_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS campaign_options (
        id TEXT PRIMARY KEY NOT NULL,
        campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
        channel TEXT NOT NULL,
        label TEXT NOT NULL,
        audience TEXT NOT NULL,
        rationale TEXT NOT NULL,
        is_paid INTEGER NOT NULL,
        cpr REAL NOT NULL,
        allocated_budget REAL NOT NULL,
        estimated_registrations INTEGER NOT NULL,
        selected INTEGER NOT NULL DEFAULT 1,
        approved INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0
      );`,
      `CREATE TABLE IF NOT EXISTS assets (
        id TEXT PRIMARY KEY NOT NULL,
        campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
        option_id TEXT REFERENCES campaign_options(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        channel TEXT,
        title TEXT NOT NULL,
        content_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        checks_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        generator_source TEXT NOT NULL DEFAULT 'template',
        updated_by TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY NOT NULL,
        campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
        actor_email TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        details_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS launch_records (
        id TEXT PRIMARY KEY NOT NULL,
        campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
        launched_by TEXT NOT NULL,
        launched_at TEXT NOT NULL,
        summary_json TEXT NOT NULL
      );`,
    ],
    "write"
  );

  for (const user of DEMO_USERS) {
    await client.execute({
      sql: `INSERT OR IGNORE INTO users (id, email, name, role) VALUES (?, ?, ?, ?)`,
      args: [user.id, user.email, user.name, user.role],
    });
  }
}

export async function resetDbForTests(): Promise<void> {
  const state = getDbState();
  await ensureDbReady();
  await state.client.batch(
    [
      "DELETE FROM launch_records;",
      "DELETE FROM audit_logs;",
      "DELETE FROM assets;",
      "DELETE FROM campaign_options;",
      "DELETE FROM campaigns;",
    ],
    "write"
  );
}
