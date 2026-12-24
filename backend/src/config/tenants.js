// Maps each subdomain to its tenant. databaseName is also the name of the
// tenant's SQLite file in DATA_DIR. Still a hard-coded placeholder: swap this
// for a lookup in a control-plane database when tenants can sign up.
const registry = {
  acme: { tenantId: "tenant_demo_001", name: "Acme Inc.", databaseName: "tenantos_acme" },
  globex: { tenantId: "tenant_demo_002", name: "Globex Corporation", databaseName: "tenantos_globex" }
};

// Own-property check: stops "constructor"/"__proto__" resolving as tenants.
export function findTenantBySubdomain(subdomain) {
  return Object.hasOwn(registry, subdomain) ? { subdomain, ...registry[subdomain] } : null;
}

export function findTenantById(tenantId) {
  const entry = Object.entries(registry).find(([, t]) => t.tenantId === tenantId);
  return entry ? { subdomain: entry[0], ...entry[1] } : null;
}
