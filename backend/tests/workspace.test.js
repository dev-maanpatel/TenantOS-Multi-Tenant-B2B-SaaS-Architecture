import { call, login, useServer } from "./helpers.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { env } from "../src/config/env.js";
import { closeDatabases, getDb } from "../src/db/database.js";
import { migrations } from "../src/db/migrations.js";

let admin;
let manager;
let member;
let globexAdmin;

useServer(async () => {
  admin = await login("acme", "admin@acme.com");
  manager = await login("acme", "manager@acme.com");
  member = await login("acme", "member@acme.com");
  globexAdmin = await login("globex", "admin@globex.com");
});

async function newProject(name = "Launch") {
  const r = await call("acme", "/api/projects", { method: "POST", token: manager, body: { name } });
  return r.json.project.id;
}

test("tasks carry a description, assignee and due date that can be cleared", async () => {
  const projectId = await newProject();
  const url = `/api/projects/${projectId}/tasks`;
  const created = await call("acme", url, {
    method: "POST",
    token: member,
    body: { title: "Write copy", description: "  Hero + pricing  ", assigneeId: "u_acme_3", dueDate: "2027-01-15" }
  });
  assert.equal(created.status, 201);
  const { task } = created.json;
  assert.equal(task.description, "Hero + pricing");
  assert.equal(task.assigneeId, "u_acme_3");
  assert.equal(task.dueDate, "2027-01-15");

  const cleared = await call("acme", `${url}/${task.id}`, {
    method: "PATCH", token: member, body: { assigneeId: null, dueDate: null }
  });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.task.assigneeId, null);
  assert.equal(cleared.json.task.dueDate, null);
  assert.equal(cleared.json.task.title, "Write copy");
});

test("assignee must be in the same tenant and dates must be real", async () => {
  const projectId = await newProject();
  const url = `/api/projects/${projectId}/tasks`;
  for (const body of [
    { title: "x", assigneeId: "u_globex_1" },
    { title: "x", assigneeId: "nobody" },
    { title: "x", dueDate: "2027-02-30" },
    { title: "x", dueDate: "tomorrow" },
    { title: "x", description: 5 }
  ]) {
    assert.equal((await call("acme", url, { method: "POST", token: member, body })).status, 400, JSON.stringify(body));
  }
});

test("removing a person unassigns their tasks", async () => {
  const projectId = await newProject();
  const url = `/api/projects/${projectId}/tasks`;
  const { task } = (await call("acme", url, {
    method: "POST", token: member, body: { title: "Mine", assigneeId: "u_acme_3" }
  })).json;
  await call("acme", "/api/users/u_acme_3", { method: "DELETE", token: admin });
  const list = await call("acme", url, { token: manager });
  assert.equal(list.json.tasks.find((t) => t.id === task.id).assigneeId, null);
});

test("every member can see the workspace directory, without emails", async () => {
  const r = await call("acme", "/api/members", { token: member });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.members.map((m) => m.id), ["u_acme_1", "u_acme_2", "u_acme_3"]);
  assert.equal(r.json.members[0].email, undefined);
  assert.equal((await call("acme", "/api/members")).status, 401);
  assert.equal((await call("globex", "/api/members", { token: globexAdmin })).json.members.length, 2);
});

test("overview counts tasks, overdue work and what is assigned to me", async () => {
  const projectId = await newProject("Roadmap");
  const url = `/api/projects/${projectId}/tasks`;
  const add = (body) => call("acme", url, { method: "POST", token: member, body });
  await add({ title: "Late", assigneeId: "u_acme_3", dueDate: "2000-01-01" });
  await add({ title: "Soon", assigneeId: "u_acme_3", dueDate: "2999-01-01" });
  await add({ title: "Someday", assigneeId: "u_acme_3" });
  await add({ title: "Shipped", assigneeId: "u_acme_3", status: "done", dueDate: "2000-01-01" });
  await add({ title: "Other", assigneeId: "u_acme_2", status: "in_progress" });

  const r = await call("acme", "/api/overview", { token: member });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.stats, {
    projects: 1,
    members: 3,
    tasks: { total: 5, todo: 3, in_progress: 1, done: 1 },
    overdue: 1,
    assignedToMe: 3
  });
  assert.deepEqual(r.json.myTasks.map((t) => t.title), ["Late", "Soon", "Someday"]);
  assert.equal(r.json.myTasks[0].projectName, "Roadmap");
  assert.equal(r.json.recentProjects[0].name, "Roadmap");

  const globex = await call("globex", "/api/overview", { token: globexAdmin });
  assert.equal(globex.json.stats.projects, 0);
  assert.equal(globex.json.stats.tasks.total, 0);
});

test("people can rename themselves", async () => {
  const r = await call("acme", "/api/auth/me", { method: "PATCH", token: member, body: { name: "  Mia M.  " } });
  assert.equal(r.status, 200);
  assert.equal(r.json.user.name, "Mia M.");
  assert.equal((await call("acme", "/api/auth/me", { token: member })).json.user.name, "Mia M.");
  assert.equal((await call("acme", "/api/auth/me", { method: "PATCH", token: member, body: { name: " " } })).status, 400);
  assert.equal((await call("acme", "/api/auth/me", { method: "PATCH", token: member, body: { role: "admin" } })).status, 400);
});

test("errors share one shape", async () => {
  const r = await call("acme", "/api/nope", { token: member });
  assert.deepEqual(r.json, { success: false, message: "Route not found" });
  const tenant = await call("nope", "/api/tenant");
  assert.deepEqual(tenant.json, { success: false, message: "Tenant not found", subdomain: "nope" });
});

test("a database from the first schema version is upgraded in place", () => {
  const dir = mkdtempSync(join(tmpdir(), "tenantos-"));
  const original = { ...env };
  try {
    closeDatabases();
    env.dataDir = dir;
    const old = new DatabaseSync(join(dir, "tenantos_acme.sqlite"));
    old.exec(migrations[0]);
    old.exec("PRAGMA user_version = 1");
    old.exec(`INSERT INTO projects (id, name, created_by, created_at) VALUES ('p1', 'Old', 'u', '2026-01-01');
              INSERT INTO tasks (id, project_id, title, status, priority, created_by, created_at)
              VALUES ('t1', 'p1', 'Kept', 'todo', 'low', 'u', '2026-01-01');`);
    old.close();

    const db = getDb("tenant_demo_001");
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, migrations.length);
    const task = db.prepare("SELECT * FROM tasks WHERE id = 't1'").get();
    assert.equal(task.title, "Kept");
    assert.equal(task.description, "");
    assert.equal(task.assignee_id, null);
  } finally {
    closeDatabases();
    Object.assign(env, original);
    rmSync(dir, { recursive: true, force: true });
  }
});
