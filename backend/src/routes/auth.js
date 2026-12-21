import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { publicUser, userStore } from "../data/userStore.js";
import { validatePassword } from "../lib/userInput.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireTenant } from "../middleware/requireTenant.js";
import { authenticate } from "../middleware/authenticate.js";
import { rateLimit } from "../middleware/rateLimit.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyFn: (req) => `${req.tenant?.tenantId}:${req.ip}`
});

const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyFn: (req) => `${req.tenant.tenantId}:${req.user.id}`
});

// A hash to compare against when the email is unknown, so response time
// doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const signToken = (tenantId, user) =>
  jwt.sign({ tenantId, tokenVersion: user.tokenVersion }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn,
    algorithm: "HS256"
  });

router.post("/login", requireTenant, loginLimiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return res.status(400).json({ success: false, message: "Email and password are required" });
  }

  const { tenantId } = req.tenant;
  const user = userStore.findByEmail(tenantId, email);
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !ok) {
    return res.status(401).json({ success: false, message: "Invalid email or password" });
  }

  res.json({ success: true, token: signToken(tenantId, user), user: publicUser(user) });
}));

router.get("/me", requireTenant, authenticate, (req, res) => {
  res.json({ success: true, user: req.user, tenant: { subdomain: req.tenant.subdomain } });
});

// Signs out the user's other sessions and returns a new token for this one.
router.post("/password", requireTenant, authenticate, passwordLimiter, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== "string" || !currentPassword) {
    return res.status(400).json({ success: false, message: "Current password is required" });
  }
  const error = validatePassword(newPassword);
  if (error) return res.status(400).json({ success: false, message: error });

  const { tenantId } = req.tenant;
  const { passwordHash } = userStore.get(tenantId, req.user.id);
  if (!(await bcrypt.compare(currentPassword, passwordHash))) {
    return res.status(400).json({ success: false, message: "Current password is incorrect" });
  }

  const user = userStore.setPassword(tenantId, req.user.id, await bcrypt.hash(newPassword, 10));
  if (!user) return res.status(401).json({ success: false, message: "User no longer exists" });
  res.json({ success: true, token: signToken(tenantId, user) });
}));

export default router;
