import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { findUserById } from "../data/demoUsers.js";

// Verifies the bearer token AND that it was issued for the tenant being
// requested. A valid token from acme must never work on globex.
export function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }

  if (!req.tenant || payload.tenantId !== req.tenant.tenantId) {
    return res.status(403).json({ success: false, message: "Token does not belong to this tenant" });
  }

  const user = findUserById(req.tenant.tenantId, payload.sub);
  if (!user) {
    return res.status(401).json({ success: false, message: "User no longer exists" });
  }

  req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
  next();
}
