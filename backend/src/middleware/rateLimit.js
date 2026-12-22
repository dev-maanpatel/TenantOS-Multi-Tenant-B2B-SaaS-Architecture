// Tiny fixed-window limiter (per key). Fine for a scaffold; use a shared store
// such as Redis once you run more than one instance.
export function rateLimit({ windowMs, max, keyFn }) {
  const hits = new Map();
  let nextSweep = Date.now() + windowMs;

  // Expired windows are dropped once per window, so keys that never come back
  // (e.g. one-off IPs) don't hold memory forever.
  function sweep(now) {
    if (now < nextSweep) return;
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
    nextSweep = now + windowMs;
  }

  const limiter = (req, res, next) => {
    const now = Date.now();
    sweep(now);
    const key = keyFn(req);
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, message: "Too many attempts, try again later" });
    }
    next();
  };

  // Number of keys currently tracked; useful for monitoring and tests.
  limiter.size = () => hits.size;
  return limiter;
}
