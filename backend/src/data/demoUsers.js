import bcrypt from "bcryptjs";

// Demo-only users, keyed by tenantId. Replace with each tenant's database later.
// Every demo account uses the password below. NEVER ship this to production.
export const DEMO_PASSWORD = "Password123!";
const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);

export const demoUsers = {
  tenant_demo_001: [
    { id: "u_acme_1", email: "admin@acme.com", name: "Alice Admin", role: "admin", passwordHash: hash },
    { id: "u_acme_2", email: "manager@acme.com", name: "Mark Manager", role: "manager", passwordHash: hash },
    { id: "u_acme_3", email: "member@acme.com", name: "Mia Member", role: "member", passwordHash: hash }
  ],
  tenant_demo_002: [
    { id: "u_globex_1", email: "admin@globex.com", name: "Gina Admin", role: "admin", passwordHash: hash },
    { id: "u_globex_2", email: "member@globex.com", name: "Gus Member", role: "member", passwordHash: hash }
  ]
};

export function findUser(tenantId, email) {
  const normalized = String(email || "").trim().toLowerCase();
  return (demoUsers[tenantId] || []).find((u) => u.email === normalized) || null;
}

export function findUserById(tenantId, id) {
  return (demoUsers[tenantId] || []).find((u) => u.id === id) || null;
}
