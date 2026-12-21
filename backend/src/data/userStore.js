import { randomUUID } from "node:crypto";
import { getDb } from "./db.js";

const fromRow = (row) =>
  row
    ? {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        passwordHash: row.password_hash,
        tokenVersion: row.token_version,
        createdAt: row.created_at
      }
    : null;

const normalizeEmail = (email) => email.trim().toLowerCase();

// The only user shape that may leave the API: no password hash.
export const publicUser = ({ id, email, name, role }) => ({ id, email, name, role });

export const userStore = {
  list: (tenantId) =>
    getDb(tenantId).prepare("SELECT * FROM users ORDER BY seq").all().map(fromRow),
  get: (tenantId, id) =>
    fromRow(getDb(tenantId).prepare("SELECT * FROM users WHERE id = ?").get(id)),
  findByEmail: (tenantId, email) =>
    fromRow(getDb(tenantId).prepare("SELECT * FROM users WHERE email = ?").get(normalizeEmail(email))),
  create(tenantId, { email, name, role, passwordHash }) {
    const id = randomUUID();
    getDb(tenantId)
      .prepare(
        "INSERT INTO users (id, email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(id, normalizeEmail(email), name, role, passwordHash, new Date().toISOString());
    return this.get(tenantId, id);
  },
  setRole(tenantId, id, role) {
    getDb(tenantId).prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
    return this.get(tenantId, id);
  },
  // Bumping token_version signs out every session that used the old password.
  setPassword(tenantId, id, passwordHash) {
    getDb(tenantId)
      .prepare("UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?")
      .run(passwordHash, id);
    return this.get(tenantId, id);
  },
  remove: (tenantId, id) =>
    getDb(tenantId).prepare("DELETE FROM users WHERE id = ?").run(id).changes > 0
};
