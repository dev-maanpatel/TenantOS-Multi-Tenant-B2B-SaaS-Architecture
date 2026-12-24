import { call, DEMO_PASSWORD, login, useServer } from "./helpers.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "../src/config/env.js";
import { closeDatabases } from "../src/db/database.js";
import { projectRepository as projectStore } from "../src/modules/projects/projects.repository.js";
import { userRepository as userStore } from "../src/modules/users/users.repository.js";

let admin;
let manager;
let globexAdmin;
useServer(async () => {
  admin = await login("acme", "admin@acme.com");
  manager = await login("acme", "manager@acme.com");
  globexAdmin = await login("globex", "admin@globex.com");
});

const newUser = { email: " New@Acme.com ", name: " New Person ", role: "manager", password: "first-password" };
const addUser = (body, token = admin) =>
  call("acme", "/api/users", { method: "POST", token, body });

test("only admins can manage users", async () => {
  assert.equal((await call("acme", "/api/users")).status, 401);
  assert.equal((await call("acme", "/api/users", { token: manager })).status, 403);
  assert.equal((await addUser(newUser, manager)).status, 403);
  const promote = { method: "PATCH", token: manager, body: { role: "admin" } };
  assert.equal((await call("acme", "/api/users/u_acme_3", promote)).status, 403);
  assert.equal((await call("acme", "/api/users/u_acme_3", { method: "DELETE", token: manager })).status, 403);
});

test("an admin adds a user, who can sign in to that tenant only", async () => {
  const created = await addUser(newUser);
  assert.equal(created.status, 201);
  const { id, ...rest } = created.json.user;
  assert.ok(id);
  assert.deepEqual(rest, { email: "new@acme.com", name: "New Person", role: "manager" });

  assert.ok(await login("acme", "new@acme.com", newUser.password));
  assert.equal(await login("globex", "new@acme.com", newUser.password), undefined);
  assert.equal((await addUser({ ...newUser, email: "NEW@acme.com" })).status, 409);

  const list = await call("acme", "/api/users", { token: admin });
  assert.equal(list.json.users.length, 4);
  assert.ok(!JSON.stringify(list.json).includes("$2"), "no password hashes in the response");
});

test("new users are validated", async () => {
  for (const bad of [
    { email: "nope" }, { email: undefined }, { name: " " }, { role: "owner" },
    { role: "constructor" }, { password: "short" }, { password: "é".repeat(40) }
  ]) {
    assert.equal((await addUser({ ...newUser, ...bad })).status, 400, JSON.stringify(bad));
  }
});

test("role changes and removal apply to existing sessions at once", async () => {
  const url = "/api/users/u_acme_2";
  const create = () => call("acme", "/api/projects", { method: "POST", token: manager, body: { name: "x" } });
  assert.equal((await create()).status, 201);

  const patched = await call("acme", url, { method: "PATCH", token: admin, body: { role: "member" } });
  assert.equal(patched.json.user.role, "member");
  assert.equal((await create()).status, 403);

  assert.equal((await call("acme", url, { method: "DELETE", token: admin })).status, 200);
  assert.equal((await call("acme", "/api/auth/me", { token: manager })).status, 401);
  assert.equal((await call("acme", url, { method: "DELETE", token: admin })).status, 404);
});

test("admins cannot demote or remove themselves, or touch another tenant", async () => {
  const self = "/api/users/u_acme_1";
  const demote = { method: "PATCH", body: { role: "member" } };
  assert.equal((await call("acme", self, { ...demote, token: admin })).status, 400);
  assert.equal((await call("acme", self, { method: "DELETE", token: admin })).status, 400);
  assert.equal((await call("globex", self, { ...demote, token: globexAdmin })).status, 404);
  assert.equal((await call("globex", self, { method: "DELETE", token: globexAdmin })).status, 404);
});

test("changing a password replaces the token and signs out old sessions", async () => {
  const change = (body) => call("acme", "/api/auth/password", { method: "POST", token: manager, body });
  const newPassword = "a-better-password";
  assert.equal((await change({ currentPassword: "wrong", newPassword })).status, 400);
  assert.equal((await change({ currentPassword: DEMO_PASSWORD, newPassword: "short" })).status, 400);

  const changed = await change({ currentPassword: DEMO_PASSWORD, newPassword });
  assert.equal(changed.status, 200);
  assert.equal((await call("acme", "/api/auth/me", { token: manager })).status, 401);
  assert.equal((await call("acme", "/api/auth/me", { token: changed.json.token })).status, 200);
  assert.equal(await login("acme", "manager@acme.com"), undefined);
  assert.ok(await login("acme", "manager@acme.com", newPassword));
});

test("data survives a restart, and production gets no demo users", () => {
  const dir = mkdtempSync(join(tmpdir(), "tenantos-"));
  const original = { ...env };
  const [acme, globex] = ["tenant_demo_001", "tenant_demo_002"];
  try {
    closeDatabases();
    env.dataDir = dir;
    projectStore.create(acme, { name: "Kept" }, "u_acme_1");
    closeDatabases();
    assert.deepEqual(projectStore.list(acme).map((p) => p.name), ["Kept"]);
    assert.equal(userStore.list(acme).length, 3);

    env.isProduction = true;
    assert.equal(userStore.list(globex).length, 0);
  } finally {
    closeDatabases();
    Object.assign(env, original);
    rmSync(dir, { recursive: true, force: true });
  }
});
