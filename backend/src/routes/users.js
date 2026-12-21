import { Router } from "express";
import bcrypt from "bcryptjs";
import { publicUser, userStore } from "../data/userStore.js";
import { validateNewUser, validateRole } from "../lib/userInput.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/authorize.js";
import { requireTenant } from "../middleware/requireTenant.js";

// Admins manage the people in their own tenant.
const router = Router();
router.use(requireTenant, authenticate, requireRole("admin"));

const fail = (res, status, message) => res.status(status).json({ success: false, message });

router.get("/", (req, res) => {
  res.json({ success: true, users: userStore.list(req.tenant.tenantId).map(publicUser) });
});

router.post("/", asyncHandler(async (req, res) => {
  const { email, name, role = "member", password } = req.body || {};
  const error = validateNewUser({ email, name, role, password });
  if (error) return fail(res, 400, error);

  // Hash first: nothing can run between the duplicate check and the insert.
  const passwordHash = await bcrypt.hash(password, 10);
  const { tenantId } = req.tenant;
  if (userStore.findByEmail(tenantId, email)) return fail(res, 409, "That email is already in use");
  const user = userStore.create(tenantId, { email, name: name.trim(), role, passwordHash });
  res.status(201).json({ success: true, user: publicUser(user) });
}));

// Admins can't demote or remove themselves, so a tenant always keeps an admin.
router.patch("/:id", (req, res) => {
  const { role } = req.body || {};
  const error = validateRole(role);
  if (error) return fail(res, 400, error);
  if (req.params.id === req.user.id) return fail(res, 400, "You cannot change your own role");
  const user = userStore.setRole(req.tenant.tenantId, req.params.id, role);
  if (!user) return fail(res, 404, "User not found");
  res.json({ success: true, user: publicUser(user) });
});

router.delete("/:id", (req, res) => {
  if (req.params.id === req.user.id) return fail(res, 400, "You cannot remove yourself");
  if (!userStore.remove(req.tenant.tenantId, req.params.id)) return fail(res, 404, "User not found");
  res.json({ success: true });
});

export default router;
