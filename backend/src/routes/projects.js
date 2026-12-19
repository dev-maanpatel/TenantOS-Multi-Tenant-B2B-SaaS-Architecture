import { Router } from "express";
import { PROJECT_SORTS, projectStore } from "../data/projectStore.js";
import { taskStore } from "../data/taskStore.js";
import taskRoutes from "./tasks.js";
import { requireTenant } from "../middleware/requireTenant.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/authorize.js";

const router = Router();
router.use(requireTenant, authenticate);
router.use("/:projectId/tasks", taskRoutes);

// Adds { total, done } so the dashboard can show progress without extra requests.
const withCounts = (tenantId, project) => ({
  ...project,
  taskCounts: taskStore.counts(tenantId, project.id)
});

function validateName(name) {
  if (typeof name !== "string" || !name.trim() || name.length > 120) {
    return "name is required (max 120 chars)";
  }
  return null;
}

function validateDescription(description) {
  if (description !== undefined && (typeof description !== "string" || description.length > 1000)) {
    return "description must be a string (max 1000 chars)";
  }
  return null;
}

function validateSearch(search) {
  if (search !== undefined && (typeof search !== "string" || search.length > 120)) {
    return "search must be a string (max 120 chars)";
  }
  return null;
}

function validateSort(sort) {
  if (sort !== undefined && !PROJECT_SORTS.includes(sort)) {
    return `sort must be one of: ${PROJECT_SORTS.join(", ")}`;
  }
  return null;
}

const notFound = (res) => res.status(404).json({ success: false, message: "Project not found" });

// Any signed-in member can read. ?search= filters by name or description, ?sort= orders.
router.get("/", (req, res) => {
  const { search, sort } = req.query;
  const error = validateSearch(search) || validateSort(sort);
  if (error) return res.status(400).json({ success: false, message: error });
  const { tenantId } = req.tenant;
  const projects = projectStore.list(tenantId, { search, sort });
  res.json({ success: true, projects: projects.map((p) => withCounts(tenantId, p)) });
});

router.get("/:id", (req, res) => {
  const project = projectStore.get(req.tenant.tenantId, req.params.id);
  if (!project) return notFound(res);
  res.json({ success: true, project: withCounts(req.tenant.tenantId, project) });
});

// Managers and admins can create.
router.post("/", requireRole("manager"), (req, res) => {
  const { name, description } = req.body || {};
  const error = validateName(name) || validateDescription(description);
  if (error) return res.status(400).json({ success: false, message: error });

  const project = projectStore.create(
    req.tenant.tenantId,
    { name: name.trim(), description: description?.trim() },
    req.user.id
  );
  res.status(201).json({ success: true, project: withCounts(req.tenant.tenantId, project) });
});

// Managers and admins can update name and/or description.
router.patch("/:id", requireRole("manager"), (req, res) => {
  const { name, description } = req.body || {};
  if (name === undefined && description === undefined) {
    return res.status(400).json({ success: false, message: "Provide name and/or description" });
  }
  const error = (name !== undefined && validateName(name)) || validateDescription(description);
  if (error) return res.status(400).json({ success: false, message: error });

  const changes = {};
  if (name !== undefined) changes.name = name.trim();
  if (description !== undefined) changes.description = description.trim();
  const project = projectStore.update(req.tenant.tenantId, req.params.id, changes);
  if (!project) return notFound(res);
  res.json({ success: true, project: withCounts(req.tenant.tenantId, project) });
});

// Only admins can delete. The project's tasks go with it.
router.delete("/:id", requireRole("admin"), (req, res) => {
  const removed = projectStore.remove(req.tenant.tenantId, req.params.id);
  if (!removed) return notFound(res);
  taskStore.removeProject(req.tenant.tenantId, req.params.id);
  res.json({ success: true });
});

export default router;
