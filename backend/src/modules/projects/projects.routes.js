import { Router } from "express";
import { handle } from "../../core/handler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/authorize.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { tasksRouter } from "../tasks/tasks.routes.js";
import { projectService } from "./projects.service.js";

export const projectsRouter = Router();
projectsRouter.use(requireTenant, authenticate);
projectsRouter.use("/:projectId/tasks", tasksRouter);

const tenantOf = (req) => req.tenant.tenantId;

// Any signed-in member can read. ?search= filters by name or description, ?sort= orders.
projectsRouter.get("/", handle((req) => ({ projects: projectService.list(tenantOf(req), req.query) })));

projectsRouter.get("/:id", handle((req) => ({ project: projectService.get(tenantOf(req), req.params.id) })));

// Managers and admins create and edit.
projectsRouter.post("/", requireRole("manager"), handle((req) => ({
  project: projectService.create(tenantOf(req), req.body, req.user.id)
}), 201));

projectsRouter.patch("/:id", requireRole("manager"), handle((req) => ({
  project: projectService.update(tenantOf(req), req.params.id, req.body)
})));

// Only admins delete. The project's tasks go with it.
projectsRouter.delete("/:id", requireRole("admin"), handle((req) => {
  projectService.remove(tenantOf(req), req.params.id);
}));
