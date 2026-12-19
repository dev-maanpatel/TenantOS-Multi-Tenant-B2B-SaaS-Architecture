import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { projectStore } from "../src/data/projectStore.js";
import { taskStore } from "../src/data/taskStore.js";
import { DEMO_PASSWORD } from "../src/data/demoUsers.js";

let server;
let base;
let admin;
let manager;
let member;
let globexAdmin;
let projectId;

async function call(tenant, path, { method = "GET", token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      "x-tenant": tenant,
      ...(token ? { authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, json: await res.json() };
}

async function login(tenant, email) {
  const r = await call(tenant, "/api/auth/login", {
    method: "POST", body: { email, password: DEMO_PASSWORD }
  });
  return r.json.token;
}

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
  admin = await login("acme", "admin@acme.com");
  manager = await login("acme", "manager@acme.com");
  member = await login("acme", "member@acme.com");
  globexAdmin = await login("globex", "admin@globex.com");
});
after(() => server.close());

beforeEach(async () => {
  projectStore.clear();
  taskStore.clear();
  const r = await call("acme", "/api/projects", {
    method: "POST", token: admin, body: { name: "Launch" }
  });
  projectId = r.json.project.id;
});

const tasksUrl = (suffix = "") => `/api/projects/${projectId}/tasks${suffix}`;
const addTask = (body, token = member) =>
  call("acme", tasksUrl(), { method: "POST", token, body });

test("members create and update tasks; only managers and up delete them", async () => {
  const created = await addTask({ title: "  Write copy  " });
  assert.equal(created.status, 201);
  const { task } = created.json;
  assert.equal(task.title, "Write copy");
  assert.equal(task.status, "todo");
  assert.equal(task.priority, "medium");

  const url = tasksUrl(`/${task.id}`);
  const updated = await call("acme", url, {
    method: "PATCH", token: member, body: { status: "done", priority: "high" }
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.task.status, "done");
  assert.equal(updated.json.task.priority, "high");
  assert.equal(updated.json.task.title, "Write copy");

  assert.equal((await call("acme", url, { method: "DELETE", token: member })).status, 403);
  assert.equal((await call("acme", url, { method: "DELETE", token: manager })).status, 200);
  assert.equal((await call("acme", url, { method: "DELETE", token: manager })).status, 404);
});

test("task input is validated", async () => {
  for (const body of [
    {}, { title: "  " }, { title: "x".repeat(201) },
    { title: "ok", status: "nope" }, { title: "ok", priority: "urgent" }
  ]) {
    assert.equal((await addTask(body)).status, 400);
  }

  const { task } = (await addTask({ title: "ok" })).json;
  for (const body of [{}, { title: "" }, { status: null }]) {
    const r = await call("acme", tasksUrl(`/${task.id}`), { method: "PATCH", token: member, body });
    assert.equal(r.status, 400);
  }
  assert.equal((await call("acme", tasksUrl("?status=nope"), { token: member })).status, 400);
});

test("tasks can be filtered by status and are counted on the project", async () => {
  await addTask({ title: "A" });
  await addTask({ title: "B", status: "done" });
  await addTask({ title: "C", status: "in_progress" });

  const done = await call("acme", tasksUrl("?status=done"), { token: member });
  assert.deepEqual(done.json.tasks.map((t) => t.title), ["B"]);

  const expected = { total: 3, done: 1 };
  const list = await call("acme", "/api/projects", { token: member });
  assert.deepEqual(list.json.projects[0].taskCounts, expected);
  const single = await call("acme", `/api/projects/${projectId}`, { token: member });
  assert.deepEqual(single.json.project.taskCounts, expected);
});

test("tasks require a token and are isolated between tenants", async () => {
  const { task } = (await addTask({ title: "Secret" })).json;
  assert.equal((await call("acme", tasksUrl())).status, 401);

  const asGlobex = (path, options) => call("globex", path, { token: globexAdmin, ...options });
  assert.equal((await asGlobex(tasksUrl())).status, 404);
  assert.equal((await asGlobex(tasksUrl(), { method: "POST", body: { title: "x" } })).status, 404);
  const url = tasksUrl(`/${task.id}`);
  assert.equal((await asGlobex(url, { method: "PATCH", body: { status: "done" } })).status, 404);
  assert.equal((await asGlobex(url, { method: "DELETE" })).status, 404);
});

test("deleting a project removes its tasks", async () => {
  await addTask({ title: "A" });
  const tenantId = (await call("acme", "/api/tenant")).json.tenant.tenantId;
  assert.equal(taskStore.list(tenantId, projectId).length, 1);

  await call("acme", `/api/projects/${projectId}`, { method: "DELETE", token: admin });
  assert.equal(taskStore.list(tenantId, projectId).length, 0);
  assert.equal((await call("acme", tasksUrl(), { token: member })).status, 404);
});
