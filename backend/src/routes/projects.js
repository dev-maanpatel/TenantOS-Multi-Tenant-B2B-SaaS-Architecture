import { Router } from "express";
import { projectStore } from "../data/projectStore.js";
import { requireTenant } from "../middleware/requireTenant.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/authorize.js";

const router = Router();
router.use(requireTenant, authenticate);

// Any signed-in member can read.
router.get("/", (req, res) => {
  res.json({ success: true, projects: projectStore.list(req.tenant.tenantId) });
});

// Managers and admins can create.
router.post("/", requireRole("manager"), (req, res) => {
  const { name, description } = req.body || {};
  if (typeof name !== "string" || !name.trim() || name.length > 120) {
    return res.status(400).json({ success: false, message: "name is required (max 120 chars)" });
  }
  if (description !== undefined && (typeof description !== "string" || description.length > 1000)) {
    return res.status(400).json({ success: false, message: "description must be a string (max 1000 chars)" });
  }
  const project = projectStore.create(
    req.tenant.tenantId,
    { name: name.trim(), description },
    req.user.id
  );
  res.status(201).json({ success: true, project });
});

// Only admins can delete.
router.delete("/:id", requireRole("admin"), (req, res) => {
  const removed = projectStore.remove(req.tenant.tenantId, req.params.id);
  if (!removed) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }
  res.json({ success: true });
});

export default router;
