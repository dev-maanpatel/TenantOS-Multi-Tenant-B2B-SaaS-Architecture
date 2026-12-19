import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { projectStore } from "../src/data/projectStore.js";
import { DEMO_PASSWORD } from "../src/data/demoUsers.js";

let server;
let base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => projectStore.clear());

async function call(tenant, path, { method = "GET", token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(tenant ? { "x-tenant": tenant } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, json: await res.json() };
}

async function login(tenant, email, password = DEMO_PASSWORD) {
  const r = await call(tenant, "/api/auth/login", { method: "POST", body: { email, password } });
  return r.json.token;
}

test("health works without a tenant", async () => {
  const r = await call(null, "/api/health");
  assert.equal(r.status, 200);
});

test("unknown tenant is 404; prototype keys are not tenants", async () => {
  assert.equal((await call("nope", "/api/tenant")).status, 404);
  assert.equal((await call("constructor", "/api/tenant")).status, 404);
});

test("login succeeds with valid credentials and fails otherwise", async () => {
  const ok = await call("acme", "/api/auth/login", {
    method: "POST", body: { email: "admin@acme.com", password: DEMO_PASSWORD }
  });
  assert.equal(ok.status, 200);
  assert.ok(ok.json.token);
  assert.equal(ok.json.user.role, "admin");
  assert.equal(ok.json.user.passwordHash, undefined);

  const bad = await call("acme", "/api/auth/login", {
    method: "POST", body: { email: "admin@acme.com", password: "wrong" }
  });
  assert.equal(bad.status, 401);

  const missing = await call("acme", "/api/auth/login", { method: "POST", body: {} });
  assert.equal(missing.status, 400);
});

test("a user from one tenant cannot log in to another", async () => {
  const r = await call("globex", "/api/auth/login", {
    method: "POST", body: { email: "admin@acme.com", password: DEMO_PASSWORD }
  });
  assert.equal(r.status, 401);
});

test("protected routes require a token", async () => {
  assert.equal((await call("acme", "/api/projects")).status, 401);
  assert.equal((await call("acme", "/api/projects", { token: "garbage" })).status, 401);
});

test("a token from acme is rejected on globex", async () => {
  const token = await login("acme", "admin@acme.com");
  const r = await call("globex", "/api/projects", { token });
  assert.equal(r.status, 403);
});

test("RBAC: member reads, manager creates, admin deletes", async () => {
  const member = await login("acme", "member@acme.com");
  const manager = await login("acme", "manager@acme.com");
  const admin = await login("acme", "admin@acme.com");

  assert.equal((await call("acme", "/api/projects", { token: member })).status, 200);
  assert.equal(
    (await call("acme", "/api/projects", { method: "POST", token: member, body: { name: "x" } })).status,
    403
  );

  const created = await call("acme", "/api/projects", {
    method: "POST", token: manager, body: { name: "Launch" }
  });
  assert.equal(created.status, 201);
  const id = created.json.project.id;

  assert.equal((await call("acme", `/api/projects/${id}`, { method: "DELETE", token: manager })).status, 403);
  assert.equal((await call("acme", `/api/projects/${id}`, { method: "DELETE", token: admin })).status, 200);
  assert.equal((await call("acme", `/api/projects/${id}`, { method: "DELETE", token: admin })).status, 404);
});

test("data is isolated between tenants", async () => {
  const acmeMgr = await login("acme", "admin@acme.com");
  const globexAdmin = await login("globex", "admin@globex.com");

  const created = await call("acme", "/api/projects", {
    method: "POST", token: acmeMgr, body: { name: "Acme secret" }
  });

  const globexList = await call("globex", "/api/projects", { token: globexAdmin });
  assert.deepEqual(globexList.json.projects, []);

  const del = await call("globex", `/api/projects/${created.json.project.id}`, {
    method: "DELETE", token: globexAdmin
  });
  assert.equal(del.status, 404);

  const acmeList = await call("acme", "/api/projects", { token: acmeMgr });
  assert.equal(acmeList.json.projects.length, 1);
});

test("project validation", async () => {
  const token = await login("acme", "admin@acme.com");
  const r = await call("acme", "/api/projects", { method: "POST", token, body: { name: "  " } });
  assert.equal(r.status, 400);
});

test("get and update a single project, scoped to the tenant", async () => {
  const member = await login("acme", "member@acme.com");
  const manager = await login("acme", "manager@acme.com");
  const globexAdmin = await login("globex", "admin@globex.com");

  const created = await call("acme", "/api/projects", {
    method: "POST", token: manager, body: { name: "Roadmap" }
  });
  const path = `/api/projects/${created.json.project.id}`;

  const got = await call("acme", path, { token: member });
  assert.equal(got.status, 200);
  assert.equal(got.json.project.name, "Roadmap");
  assert.equal((await call("acme", "/api/projects/missing", { token: member })).status, 404);

  assert.equal((await call("acme", path, { method: "PATCH", token: member, body: { name: "x" } })).status, 403);
  assert.equal((await call("acme", path, { method: "PATCH", token: manager, body: {} })).status, 400);
  assert.equal((await call("acme", path, { method: "PATCH", token: manager, body: { name: " " } })).status, 400);

  const updated = await call("acme", path, {
    method: "PATCH", token: manager, body: { name: " Roadmap 2027 ", description: "Next year" }
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.project.name, "Roadmap 2027");
  assert.equal(updated.json.project.description, "Next year");
  assert.ok(updated.json.project.updatedAt);

  assert.equal((await call("globex", path, { token: globexAdmin })).status, 404);
  assert.equal(
    (await call("globex", path, { method: "PATCH", token: globexAdmin, body: { name: "pwned" } })).status,
    404
  );
});

test("project search matches name or description within the tenant", async () => {
  const acme = await login("acme", "admin@acme.com");
  const globex = await login("globex", "admin@globex.com");
  const add = (tenant, token, body) =>
    call(tenant, "/api/projects", { method: "POST", token, body });

  await add("acme", acme, { name: "Website Redesign" });
  await add("acme", acme, { name: "Launch", description: "New website copy" });
  await add("acme", acme, { name: "Payroll" });
  await add("globex", globex, { name: "Globex website" });

  const names = async (query) =>
    (await call("acme", `/api/projects${query}`, { token: acme })).json.projects.map((p) => p.name);

  assert.deepEqual(await names("?search=WEBSITE"), ["Website Redesign", "Launch"]);
  assert.deepEqual(await names("?search=nothing"), []);
  assert.equal((await names("?search=")).length, 3);

  const repeated = await call("acme", "/api/projects?search=a&search=b", { token: acme });
  assert.equal(repeated.status, 400);
});

test("project list can be sorted and combined with search", async () => {
  const token = await login("acme", "admin@acme.com");
  for (const name of ["beta site", "Alpha", "Gamma site"]) {
    await call("acme", "/api/projects", { method: "POST", token, body: { name } });
  }

  const names = async (query) =>
    (await call("acme", `/api/projects${query}`, { token })).json.projects.map((p) => p.name);

  assert.deepEqual(await names(""), ["beta site", "Alpha", "Gamma site"]);
  assert.deepEqual(await names("?sort=newest"), ["Gamma site", "Alpha", "beta site"]);
  assert.deepEqual(await names("?sort=name"), ["Alpha", "beta site", "Gamma site"]);
  assert.deepEqual(await names("?search=site&sort=newest"), ["Gamma site", "beta site"]);

  for (const query of ["?sort=bogus", "?sort=constructor", "?sort=name&sort=newest"]) {
    assert.equal((await call("acme", `/api/projects${query}`, { token })).status, 400);
  }
});

test("project descriptions are trimmed on create and update", async () => {
  const token = await login("acme", "admin@acme.com");
  const created = await call("acme", "/api/projects", {
    method: "POST", token, body: { name: "Launch", description: "  First draft  " }
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.project.description, "First draft");

  const updated = await call("acme", `/api/projects/${created.json.project.id}`, {
    method: "PATCH", token, body: { description: "  Final copy  " }
  });
  assert.equal(updated.json.project.description, "Final copy");

  const plain = await call("acme", "/api/projects", { method: "POST", token, body: { name: "Plain" } });
  assert.equal(plain.json.project.description, "");
});
