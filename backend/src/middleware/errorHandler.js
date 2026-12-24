import { HttpError } from "../core/httpError.js";

export function notFoundRoute(req, res, next) {
  next(HttpError.notFound("Route not found"));
}

// Every error response has the same shape: { success: false, message, ...details }.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ success: false, message: err.message, ...err.details });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON body" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body is too large" });
  }
  console.error(err);
  res.status(500).json({ success: false, message: "Internal server error" });
}
