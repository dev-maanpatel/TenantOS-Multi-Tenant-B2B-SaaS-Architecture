import express from "express";
import helmet from "helmet";
import { resolveTenant } from "./middleware/resolveTenant.js";
import { requireTenant } from "./middleware/requireTenant.js";
import authRoutes from "./routes/auth.js";
import projectRoutes from "./routes/projects.js";
import userRoutes from "./routes/users.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));
  app.use(resolveTenant);

  app.get("/api/health", (req, res) => {
    res.json({ success: true, message: "TenantOS API is running" });
  });

  app.get("/api/tenant", requireTenant, (req, res) => {
    const { subdomain, tenantId, databaseName } = req.tenant;
    res.json({ success: true, tenant: { subdomain, tenantId, databaseName } });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/projects", projectRoutes);
  app.use("/api/users", userRoutes);

  app.use("/api", (req, res) => {
    res.status(404).json({ success: false, message: "Route not found" });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ success: false, message: "Invalid JSON body" });
    }
    console.error(err);
    res.status(500).json({ success: false, message: "Internal server error" });
  });

  return app;
}
