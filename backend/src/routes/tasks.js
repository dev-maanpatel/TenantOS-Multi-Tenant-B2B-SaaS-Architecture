import { Router } from "express";
import { projectStore } from "../data/projectStore.js";
import { TASK_PRIORITIES, TASK_STATUSES, taskStore } from "../data/taskStore.js";
import { requireRole } from "../middleware/authorize.js";

// Mounted at /api/projects/:projectId/tasks by the projects router, which has
// already checked the tenant and the signed-in user.
const router = Router({ mergeParams: true });

// Every task route needs a project that exists in the current tenant.
router.use((req, res, next) => {
  if (!projectStore.get(req.tenant.tenantId, req.params.projectId)) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }
  next();
});

function validateTitle(title) {
  if (typeof title !== "string" || !title.trim() || title.length > 200) {
    return "title is required (max 200 chars)";
  }
  return null;
}

function validateOption(field, value, allowed) {
  if (value !== undefined && !allowed.includes(value)) {
    return `${field} must be one of: ${allowed.join(", ")}`;
  }
  return null;
}

const validateOptions = ({ status, priority }) =>
  validateOption("status", status, TASK_STATUSES) ||
  validateOption("priority", priority, TASK_PRIORITIES);

const badRequest = (res, message) => res.status(400).json({ success: false, message });
const notFound = (res) => res.status(404).json({ success: false, message: "Task not found" });

// Any signed-in member can read. ?status= filters.
router.get("/", (req, res) => {
  const { status } = req.query;
  const error = validateOption("status", status, TASK_STATUSES);
  if (error) return badRequest(res, error);
  const tasks = taskStore.list(req.tenant.tenantId, req.params.projectId, { status });
  res.json({ success: true, tasks });
});

// Members do the day-to-day work, so they can create and update tasks.
router.post("/", (req, res) => {
  const { title, status, priority } = req.body || {};
  const error = validateTitle(title) || validateOptions({ status, priority });
  if (error) return badRequest(res, error);

  const task = taskStore.create(
    req.tenant.tenantId,
    req.params.projectId,
    { title: title.trim(), status, priority },
    req.user.id
  );
  res.status(201).json({ success: true, task });
});

router.patch("/:taskId", (req, res) => {
  const { title, status, priority } = req.body || {};
  if (title === undefined && status === undefined && priority === undefined) {
    return badRequest(res, "Provide title, status and/or priority");
  }
  const error =
    (title !== undefined && validateTitle(title)) || validateOptions({ status, priority });
  if (error) return badRequest(res, error);

  const changes = {};
  if (title !== undefined) changes.title = title.trim();
  if (status !== undefined) changes.status = status;
  if (priority !== undefined) changes.priority = priority;
  const { projectId, taskId } = req.params;
  const task = taskStore.update(req.tenant.tenantId, projectId, taskId, changes);
  if (!task) return notFound(res);
  res.json({ success: true, task });
});

// Managers and admins can delete.
router.delete("/:taskId", requireRole("manager"), (req, res) => {
  const { projectId, taskId } = req.params;
  if (!taskStore.remove(req.tenant.tenantId, projectId, taskId)) return notFound(res);
  res.json({ success: true });
});

export default router;
