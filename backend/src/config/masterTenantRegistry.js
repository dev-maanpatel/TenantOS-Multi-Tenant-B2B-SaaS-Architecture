// Maps each subdomain to its tenant. databaseName is also the name of the
// tenant's SQLite file in DATA_DIR.
export const masterTenantRegistry = {
  acme: { tenantId: "tenant_demo_001", databaseName: "tenantos_acme" },
  globex: { tenantId: "tenant_demo_002", databaseName: "tenantos_globex" }
};
