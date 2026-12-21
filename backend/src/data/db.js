import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { env } from "../config/env.js";
import { masterTenantRegistry } from "../config/masterTenantRegistry.js";
import { demoUsersFor } from "./demoUsers.js";

// Each tenant has its own SQLite file, so a query can never cross tenants.
const connections = new Map();

// Append new steps to change the schema; never edit one that has shipped.
// PRAGMA user_version records how many steps a database has already run.
const migrations = [
  `CREATE TABLE users (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     id TEXT NOT NULL UNIQUE,
     email TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     role TEXT NOT NULL CHECK (role IN ('member', 'manager', 'admin')),
     password_hash TEXT NOT NULL,
     token_version INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL
   );
   CREATE TABLE projects (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     id TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     created_by TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT
   );
   CREATE TABLE tasks (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     id TEXT NOT NULL UNIQUE,
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done')),
     priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
     created_by TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT
   );
   CREATE INDEX tasks_by_project ON tasks(project_id);`
];

function seedDemoUsers(db, tenantId) {
  const insert = db.prepare(
    "INSERT INTO users (id, email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  for (const u of demoUsersFor(tenantId)) {
    insert.run(u.id, u.email, u.name, u.role, u.passwordHash, new Date().toISOString());
  }
}

function migrate(db, tenantId) {
  const version = db.prepare("PRAGMA user_version").get().user_version;
  if (version >= migrations.length) return;
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const step of migrations.slice(version)) db.exec(step);
    // Demo accounts have a public password, so production never gets them.
    if (version === 0 && !env.isProduction) seedDemoUsers(db, tenantId);
    db.exec(`PRAGMA user_version = ${migrations.length}`);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function open(tenantId) {
  const tenant = Object.values(masterTenantRegistry).find((t) => t.tenantId === tenantId);
  if (!tenant) throw new Error(`Unknown tenant: ${tenantId}`);

  let file = ":memory:";
  if (env.dataDir !== ":memory:") {
    mkdirSync(env.dataDir, { recursive: true });
    file = join(env.dataDir, `${tenant.databaseName}.sqlite`);
  }
  const db = new DatabaseSync(file);
  try {
    db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
    migrate(db, tenantId);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

export function getDb(tenantId) {
  if (!connections.has(tenantId)) connections.set(tenantId, open(tenantId));
  return connections.get(tenantId);
}

// With in-memory databases this also discards the data, which tests rely on.
export function closeDatabases() {
  for (const db of connections.values()) db.close();
  connections.clear();
}
