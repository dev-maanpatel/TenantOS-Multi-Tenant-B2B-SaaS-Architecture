import { env } from "../config/env.js";
import { findTenantBySubdomain } from "../config/tenants.js";
import { HttpError } from "../core/httpError.js";

// Reads the tenant from the subdomain (acme.example.com) and sets req.tenant,
// or null when the request is for the bare domain.
export function resolveTenant(req, res, next) {
  const hostname = (req.hostname || "").toLowerCase();
  const suffix = `.${env.baseDomain}`;
  let subdomain = hostname.endsWith(suffix) ? hostname.slice(0, -suffix.length) : "";

  // Dev/test convenience only: lets tools without wildcard DNS pick a tenant.
  // Disabled in production so a client can't override the host-based tenant.
  if (!subdomain && !env.isProduction && req.headers["x-tenant"]) {
    subdomain = String(req.headers["x-tenant"]).toLowerCase();
  }

  if (!subdomain || subdomain === "www") {
    req.tenant = null;
    return next();
  }

  const tenant = findTenantBySubdomain(subdomain);
  if (!tenant) return next(HttpError.notFound("Tenant not found", { subdomain }));
  req.tenant = tenant;
  next();
}
