import { HttpError } from "../core/httpError.js";
import { verifyToken } from "../modules/auth/tokens.js";
import { publicUser, userRepository } from "../modules/users/users.repository.js";

// Verifies the bearer token AND that it was issued for the tenant being
// requested. A valid token from acme must never work on globex.
export function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return next(HttpError.unauthorized());

  const payload = verifyToken(token);
  if (!payload) return next(HttpError.unauthorized("Invalid or expired token"));

  if (!req.tenant || payload.tenantId !== req.tenant.tenantId) {
    return next(HttpError.forbidden("Token does not belong to this tenant"));
  }

  const user = userRepository.get(req.tenant.tenantId, payload.sub);
  if (!user) return next(HttpError.unauthorized("User no longer exists"));

  // Tokens issued before the last password change are no longer valid.
  if (payload.tokenVersion !== user.tokenVersion) {
    return next(HttpError.unauthorized("Session expired, sign in again"));
  }

  req.user = publicUser(user);
  next();
}
