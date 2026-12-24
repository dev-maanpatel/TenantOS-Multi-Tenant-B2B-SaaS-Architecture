// Wraps a route so it can return its response body (sync or async) instead of
// calling res.json, and so rejected promises reach the error handler
// (Express 4 does not catch them on its own).
//
//   router.get("/", handle((req) => ({ projects: list() })));
//   router.post("/", handle((req) => ({ project }), 201));
export const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    const body = await fn(req, res);
    res.status(status).json({ success: true, ...body });
  } catch (error) {
    next(error);
  }
};
