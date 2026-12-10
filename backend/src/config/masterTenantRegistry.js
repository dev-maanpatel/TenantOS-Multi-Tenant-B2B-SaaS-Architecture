// Dummy master DB registry for Week 1.
// Replace this in a later task with a real master database lookup.
export const masterTenantRegistry = {
  acme: {
    tenantId: "tenant_demo_001",
    databaseName: "tenantos_acme",
    connectionString: "mongodb://placeholder/tenantos_acme"
  },
  globex: {
    tenantId: "tenant_demo_002",
    databaseName: "tenantos_globex",
    connectionString: "mongodb://placeholder/tenantos_globex"
  }
};
