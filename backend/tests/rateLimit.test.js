import { test } from "node:test";
import assert from "node:assert/strict";
import { rateLimit } from "../src/middleware/rateLimit.js";

// Minimal stand-ins for Express' req/res: enough for the limiter.
function run(limiter, key) {
  const res = {
    statusCode: 200,
    headers: {},
    set(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  let passed = false;
  limiter({ key }, res, () => { passed = true; });
  return { passed, res };
}

const keyFn = (req) => req.key;

test("blocks a key after max hits and sets Retry-After", () => {
  const limiter = rateLimit({ windowMs: 60_000, max: 2, keyFn });
  assert.equal(run(limiter, "a").passed, true);
  assert.equal(run(limiter, "a").passed, true);

  const blocked = run(limiter, "a");
  assert.equal(blocked.passed, false);
  assert.equal(blocked.res.statusCode, 429);
  assert.equal(blocked.res.headers["Retry-After"], "60");

  // Other keys have their own budget.
  assert.equal(run(limiter, "b").passed, true);
});

test("allows a key again once its window has passed", (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const limiter = rateLimit({ windowMs: 1000, max: 1, keyFn });
  assert.equal(run(limiter, "a").passed, true);
  assert.equal(run(limiter, "a").passed, false);

  t.mock.timers.tick(1000);
  assert.equal(run(limiter, "a").passed, true);
});

test("forgets expired keys so memory stays bounded", (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const limiter = rateLimit({ windowMs: 1000, max: 5, keyFn });
  for (let i = 0; i < 100; i++) run(limiter, `ip-${i}`);
  assert.equal(limiter.size(), 100);

  t.mock.timers.tick(1000);
  run(limiter, "fresh");
  assert.equal(limiter.size(), 1);
});
