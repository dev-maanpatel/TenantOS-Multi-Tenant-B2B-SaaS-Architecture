import { ROLES } from "../config/roles.js";

export function validatePassword(password) {
  // bcrypt ignores everything after 72 bytes, so longer passwords are refused.
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
    return "password must be at least 8 characters and at most 72 bytes";
  }
  return null;
}

export function validateRole(role) {
  if (typeof role !== "string" || !Object.hasOwn(ROLES, role)) {
    return `role must be one of: ${Object.keys(ROLES).join(", ")}`;
  }
  return null;
}

export function validateNewUser({ email, name, role, password }) {
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return "a valid email is required";
  }
  if (typeof name !== "string" || !name.trim() || name.length > 120) {
    return "name is required (max 120 chars)";
  }
  return validateRole(role) || validatePassword(password);
}
