import { Router } from "express";
import { handle } from "../../core/handler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { projectRepository } from "../projects/projects.repository.js";
import { taskRepository } from "../tasks/tasks.repository.js";
import { userRepository } from "../users/users.repository.js";

// /api/overview — the numbers and lists on the home page, in one request.
export const overviewRouter = Router();
overviewRouter.use(requireTenant, authenticate);

overviewRouter.get("/", handle((req) => {
  const { tenantId } = req.tenant;
  const today = new Date().toISOString().slice(0, 10);
  const { total, todo, in_progress, done, overdue, mine } = taskRepository.stats(tenantId, req.user.id, today);
  return {
    stats: {
      projects: projectRepository.count(tenantId),
      members: userRepository.count(tenantId),
      tasks: { total, todo, in_progress, done },
      overdue,
      assignedToMe: mine
    },
    myTasks: taskRepository.openAssignedTo(tenantId, req.user.id, 8),
    recentProjects: projectRepository.list(tenantId, { sort: "updated" }).slice(0, 4)
  };
}));
