// Tiny fixed-window limiter (per key). Fine for a scaffold; use a shared store
// such as Redis once you run more than one instance.
export function rateLimit({ windowMs, max, keyFn }) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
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
}
