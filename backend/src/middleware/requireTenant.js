export function requireTenant(req, res, next) {
  if (!req.tenant) {
    return res.status(400).json({
      success: false,
      message: "No tenant subdomain detected"
    });
  }
  next();
}
