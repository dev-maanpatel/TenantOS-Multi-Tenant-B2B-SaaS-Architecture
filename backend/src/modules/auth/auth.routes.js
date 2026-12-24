import { Router } from "express";
import { handle } from "../../core/handler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { authService } from "./auth.service.js";

export const authRouter = Router();
authRouter.use(requireTenant);

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const loginLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  max: 20,
  keyFn: (req) => `${req.tenant.tenantId}:${req.ip}`
});

const passwordLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  max: 10,
  keyFn: (req) => `${req.tenant.tenantId}:${req.user.id}`
});

authRouter.post("/login", loginLimiter, handle((req) =>
  authService.login(req.tenant.tenantId, req.body ?? {})));

authRouter.get("/me", authenticate, handle((req) => ({
  user: req.user,
  tenant: { subdomain: req.tenant.subdomain, name: req.tenant.name }
})));

authRouter.patch("/me", authenticate, handle((req) => ({
  user: authService.updateProfile(req.tenant.tenantId, req.user.id, req.body)
})));

authRouter.post("/password", authenticate, passwordLimiter, handle((req) =>
  authService.changePassword(req.tenant.tenantId, req.user.id, req.body)));
