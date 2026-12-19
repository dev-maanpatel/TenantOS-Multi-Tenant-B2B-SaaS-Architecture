const isProduction = process.env.NODE_ENV === "production";

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in production");
}

export const env = {
  isProduction,
  baseDomain: process.env.BASE_DOMAIN || "localhost",
  // Dev-only fallback so the scaffold runs out of the box.
  jwtSecret: process.env.JWT_SECRET || "dev-only-insecure-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1h"
};
