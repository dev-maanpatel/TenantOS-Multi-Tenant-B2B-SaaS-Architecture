import "./setup.js";
import { after, before, beforeEach } from "node:test";
import { createApp } from "../src/app.js";
import { closeDatabases } from "../src/db/database.js";
import { DEMO_PASSWORD } from "../src/db/demoUsers.js";

export { DEMO_PASSWORD };

let base;

// Starts the API for a test file, with fresh databases for every test. onReady
// runs once the server is up, e.g. to sign in (separate root hooks can overlap).
export function useServer(onReady) {
  let server;
  before(async () => {
    server = createApp().listen(0);
    await new Promise((r) => server.once("listening", r));
    base = `http://127.0.0.1:${server.address().port}`;
    await onReady?.();
  });
  after(() => server.close());
  beforeEach(closeDatabases);
}

export async function call(tenant, path, { method = "GET", token, body } = {}) {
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

export async function login(tenant, email, password = DEMO_PASSWORD) {
  const r = await call(tenant, "/api/auth/login", { method: "POST", body: { email, password } });
  return r.json.token;
}
