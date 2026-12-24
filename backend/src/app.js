import express from "express";
import helmet from "helmet";
import { handle } from "./core/handler.js";
import { errorHandler, notFoundRoute } from "./middleware/errorHandler.js";
import { requireTenant } from "./middleware/requireTenant.js";
import { resolveTenant } from "./middleware/resolveTenant.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { overviewRouter } from "./modules/overview/overview.routes.js";
import { projectsRouter } from "./modules/projects/projects.routes.js";
import { membersRouter, usersRouter } from "./modules/users/users.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));
  app.use(resolveTenant);

  app.get("/api/health", handle(() => ({ message: "TenantOS API is running" })));

  // Public facts about the workspace, shown on the sign-in page.
  app.get("/api/tenant", requireTenant, handle((req) => {
    const { subdomain, tenantId, name, databaseName } = req.tenant;
    return { tenant: { subdomain, tenantId, name, databaseName } };
  }));

  app.use("/api/auth", authRouter);
  app.use("/api/overview", overviewRouter);
  app.use("/api/projects", projectsRouter);
  app.use("/api/members", membersRouter);
  app.use("/api/users", usersRouter);

  app.use("/api", notFoundRoute);
  app.use(errorHandler);
  return app;
}
