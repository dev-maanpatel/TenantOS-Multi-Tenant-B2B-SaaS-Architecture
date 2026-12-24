// The one error type routes and services throw. The error handler turns it
// into a JSON response; anything else becomes a 500.
export class HttpError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }

  static badRequest = (message, details) => new HttpError(400, message, details);
  static unauthorized = (message = "Authentication required") => new HttpError(401, message);
  static forbidden = (message = "You do not have access to this") => new HttpError(403, message);
  static notFound = (message = "Not found", details) => new HttpError(404, message, details);
  static conflict = (message) => new HttpError(409, message);
}
