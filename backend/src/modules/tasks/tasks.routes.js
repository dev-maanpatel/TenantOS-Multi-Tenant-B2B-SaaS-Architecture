import { Router } from "express";
import { handle } from "../../core/handler.js";
import { requireRole } from "../../middleware/authorize.js";
import { projectService } from "../projects/projects.service.js";
import { taskService } from "./tasks.service.js";

// Mounted at /api/projects/:projectId/tasks by the projects router, which has
// already checked the tenant and the signed-in user.
export const tasksRouter = Router({ mergeParams: true });

// Every task route needs a project that exists in the current tenant.
tasksRouter.use((req, res, next) => {
  projectService.assertExists(req.tenant.tenantId, req.params.projectId);
  next();
});

const scope = (req) => [req.tenant.tenantId, req.params.projectId];

// Any member can read, create and update: they do the day-to-day work.
tasksRouter.get("/", handle((req) => ({ tasks: taskService.list(...scope(req), req.query) })));

tasksRouter.post("/", handle((req) => ({
  task: taskService.create(...scope(req), req.body, req.user.id)
}), 201));

tasksRouter.patch("/:taskId", handle((req) => ({
  task: taskService.update(...scope(req), req.params.taskId, req.body)
})));

// Managers and admins delete.
tasksRouter.delete("/:taskId", requireRole("manager"), handle((req) => {
  taskService.remove(...scope(req), req.params.taskId);
}));
