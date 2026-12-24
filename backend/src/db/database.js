import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { env } from "../config/env.js";
import { findTenantById } from "../config/tenants.js";
import { demoUsersFor } from "./demoUsers.js";
import { migrations } from "./migrations.js";

// Each tenant has its own SQLite file, so a query can never cross tenants.
const connections = new Map();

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
  const tenant = findTenantById(tenantId);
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

// Builds "a = ?, b = ?" plus values from the keys of `changes` that `columns`
// knows, so an update only touches the fields that were sent.
export function setClause(changes, columns) {
  const keys = Object.keys(changes).filter((k) => Object.hasOwn(columns, k));
  return {
    sql: keys.map((k) => `${columns[k]} = ?`).join(", "),
    values: keys.map((k) => changes[k])
  };
}
