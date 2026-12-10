import { masterTenantRegistry } from "../config/masterTenantRegistry.js";

export function resolveTenant(req, res, next) {
  const hostname = (req.hostname || "").toLowerCase();
  const baseDomain = process.env.BASE_DOMAIN || "localhost";

  // Expected examples: acme.example.com or acme.localhost
  const suffix = `.${baseDomain}`;
  const subdomain = hostname.endsWith(suffix)
    ? hostname.slice(0, -suffix.length)
    : "";

  if (!subdomain || subdomain === "www") {
    req.tenant = null;
    return next();
  }

  const tenant = masterTenantRegistry[subdomain];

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
