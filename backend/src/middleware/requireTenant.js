import { HttpError } from "../core/httpError.js";

export function requireTenant(req, res, next) {
  next(req.tenant ? undefined : HttpError.badRequest("No tenant subdomain detected"));
}
