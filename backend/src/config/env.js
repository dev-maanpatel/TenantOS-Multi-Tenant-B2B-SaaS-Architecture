import { fileURLToPath } from "node:url";

const isProduction = process.env.NODE_ENV === "production";

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in production");
}

export const env = {
  isProduction,
  baseDomain: process.env.BASE_DOMAIN || "localhost",
  // Dev-only fallback so the scaffold runs out of the box.
  jwtSecret: process.env.JWT_SECRET || "dev-only-insecure-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1h",
  // Folder for the tenant databases, or ":memory:" to keep nothing on disk.
  dataDir: process.env.DATA_DIR || fileURLToPath(new URL("../../data", import.meta.url))
};
