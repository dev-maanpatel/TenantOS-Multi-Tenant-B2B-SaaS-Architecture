// Adds a user from the command line, e.g. the first admin in production:
//   NEW_USER_PASSWORD=... npm run create-user -- acme you@company.com "Your Name" admin
import bcrypt from "bcryptjs";
import { masterTenantRegistry } from "../config/masterTenantRegistry.js";
import { closeDatabases } from "../data/db.js";
import { userStore } from "../data/userStore.js";
import { validateNewUser } from "../lib/userInput.js";

function fail(message) {
  console.error(message);
  process.exit(1);
}

const [subdomain = "", email, name, role = "member"] = process.argv.slice(2);
// Read from the environment so it isn't visible in the process arguments.
const password = process.env.NEW_USER_PASSWORD;

if (!Object.hasOwn(masterTenantRegistry, subdomain)) {
  fail("Usage: npm run create-user -- <tenant> <email> <name> [role]  (set NEW_USER_PASSWORD)");
}
const error = validateNewUser({ email, name, role, password });
if (error) fail(error);

const { tenantId } = masterTenantRegistry[subdomain];
if (userStore.findByEmail(tenantId, email)) fail("That email is already in use");
userStore.create(tenantId, {
  email, name: name.trim(), role, passwordHash: bcrypt.hashSync(password, 10)
});
closeDatabases();
console.log(`Created ${role} ${email} in ${subdomain}`);
