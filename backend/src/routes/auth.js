import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { findUser } from "../data/demoUsers.js";
import { requireTenant } from "../middleware/requireTenant.js";
import { authenticate } from "../middleware/authenticate.js";
import { rateLimit } from "../middleware/rateLimit.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyFn: (req) => `${req.tenant?.tenantId}:${req.ip}`
});

// A hash to compare against when the email is unknown, so response time
// doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

router.post("/login", requireTenant, loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return res.status(400).json({ success: false, message: "Email and password are required" });
  }

  const user = findUser(req.tenant.tenantId, email);
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !ok) {
    return res.status(401).json({ success: false, message: "Invalid email or password" });
  }

  const token = jwt.sign(
    { tenantId: req.tenant.tenantId, role: user.role },
    env.jwtSecret,
    { subject: user.id, expiresIn: env.jwtExpiresIn, algorithm: "HS256" }
  );

  res.json({
    success: true,
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role }
  });
});

router.get("/me", requireTenant, authenticate, (req, res) => {
  res.json({ success: true, user: req.user, tenant: { subdomain: req.tenant.subdomain } });
});

export default router;
