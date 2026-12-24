import { hasRole } from "../config/roles.js";
import { HttpError } from "../core/httpError.js";

// Usage: router.delete("/:id", requireRole("manager"), handler)
export function requireRole(minimumRole) {
  return (req, res, next) => {
    const allowed = req.user && hasRole(req.user.role, minimumRole);
    next(allowed ? undefined : HttpError.forbidden(`Requires ${minimumRole} role or higher`));
  };
}
