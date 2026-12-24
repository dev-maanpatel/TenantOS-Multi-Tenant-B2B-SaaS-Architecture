import bcrypt from "bcryptjs";

// Development-only accounts, added when a tenant database is first created.
// Production databases are never seeded; use `npm run create-user` there.
export const DEMO_PASSWORD = "Password123!";

const demoUsers = {
  tenant_demo_001: [
    { id: "u_acme_1", email: "admin@acme.com", name: "Alice Admin", role: "admin" },
    { id: "u_acme_2", email: "manager@acme.com", name: "Mark Manager", role: "manager" },
    { id: "u_acme_3", email: "member@acme.com", name: "Mia Member", role: "member" }
  ],
  tenant_demo_002: [
    { id: "u_globex_1", email: "admin@globex.com", name: "Gina Admin", role: "admin" },
    { id: "u_globex_2", email: "member@globex.com", name: "Gus Member", role: "member" }
  ]
};

let passwordHash;

export function demoUsersFor(tenantId) {
  passwordHash ??= bcrypt.hashSync(DEMO_PASSWORD, 10);
  return (demoUsers[tenantId] ?? []).map((u) => ({ ...u, passwordHash }));
}
