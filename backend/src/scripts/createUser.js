// Adds a user from the command line, e.g. the first admin in production:
//   NEW_USER_PASSWORD=... npm run create-user -- acme you@company.com "Your Name" admin
import { findTenantBySubdomain } from "../config/tenants.js";
import { HttpError } from "../core/httpError.js";
import { closeDatabases } from "../db/database.js";
import { userService } from "../modules/users/users.service.js";

const [subdomain = "", email, name, role = "member"] = process.argv.slice(2);
// Read from the environment so it isn't visible in the process arguments.
const password = process.env.NEW_USER_PASSWORD;

const tenant = findTenantBySubdomain(subdomain);
if (!tenant) {
  console.error("Usage: npm run create-user -- <tenant> <email> <name> [role]  (set NEW_USER_PASSWORD)");
  process.exit(1);
}

try {
  await userService.create(tenant.tenantId, { email, name, role, password });
  console.log(`Created ${role} ${email} in ${subdomain}`);
} catch (error) {
  console.error(error instanceof HttpError ? error.message : error);
  process.exitCode = 1;
} finally {
  closeDatabases();
}
