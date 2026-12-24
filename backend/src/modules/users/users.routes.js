import { Router } from "express";
import { handle } from "../../core/handler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/authorize.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { userService } from "./users.service.js";

// /api/users — admins manage the people in their own tenant.
export const usersRouter = Router();
usersRouter.use(requireTenant, authenticate, requireRole("admin"));

usersRouter.get("/", handle((req) => ({ users: userService.list(req.tenant.tenantId) })));

usersRouter.post("/", handle(async (req) => ({
  user: await userService.create(req.tenant.tenantId, req.body)
}), 201));

usersRouter.patch("/:id", handle((req) => ({
  user: userService.changeRole(req.tenant.tenantId, req.user, req.params.id, req.body)
})));

usersRouter.delete("/:id", handle((req) => {
  userService.remove(req.tenant.tenantId, req.user, req.params.id);
}));

// /api/members — everyone signed in can see who is in the workspace.
export const membersRouter = Router();
membersRouter.use(requireTenant, authenticate);
membersRouter.get("/", handle((req) => ({ members: userService.directory(req.tenant.tenantId) })));
