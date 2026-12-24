import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";

export const signToken = (tenantId, user) =>
  jwt.sign({ tenantId, tokenVersion: user.tokenVersion }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn,
    algorithm: "HS256"
  });

// Returns the payload, or null when the token is invalid or expired.
export function verifyToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    return null;
  }
}
