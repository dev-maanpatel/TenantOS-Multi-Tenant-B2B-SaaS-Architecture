import { hasRole } from "../config/roles.js";

// Usage: router.delete("/:id", authenticate, requireRole("manager"), handler)
export function requireRole(minimumRole) {
  return (req, res, next) => {
    if (!req.user || !hasRole(req.user.role, minimumRole)) {
      return res.status(403).json({
        success: false,
        message: `Requires ${minimumRole} role or higher`
      });
    }
    next();
  };
}
