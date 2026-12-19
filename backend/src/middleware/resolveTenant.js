import { masterTenantRegistry } from "../config/masterTenantRegistry.js";
import { env } from "../config/env.js";

export function resolveTenant(req, res, next) {
  const hostname = (req.hostname || "").toLowerCase();
  const suffix = `.${env.baseDomain}`;
  let subdomain = hostname.endsWith(suffix)
    ? hostname.slice(0, -suffix.length)
    : "";

  // Dev/test convenience only: lets tools without wildcard DNS pick a tenant.
  // Disabled in production so a client can't override the host-based tenant.
  if (!subdomain && !env.isProduction && req.headers["x-tenant"]) {
    subdomain = String(req.headers["x-tenant"]).toLowerCase();
  }

  if (!subdomain || subdomain === "www") {
    req.tenant = null;
    return next();
  }

  // Own-property check: stops "constructor"/"__proto__" resolving as tenants.
  const tenant = Object.hasOwn(masterTenantRegistry, subdomain)
    ? masterTenantRegistry[subdomain]
    : null;

  if (!tenant) {
    return res.status(404).json({
      success: false,
      message: "Tenant not found",
      subdomain
    });
  }

  req.tenant = { subdomain, ...tenant };
  next();
}
