import { HttpError } from "../../core/httpError.js";
import { field, parse } from "../../core/validate.js";
import { PROJECT_SORTS, projectRepository } from "./projects.repository.js";

const projectSchema = {
  name: field.text({ max: 120, required: true }),
  description: field.text({ max: 1000 })
};

const listSchema = {
  search: field.text({ max: 120 }),
  sort: field.oneOf(PROJECT_SORTS)
};

const notFound = () => HttpError.notFound("Project not found");

export const projectService = {
  list: (tenantId, query) => projectRepository.list(tenantId, parse(listSchema, query)),

  get(tenantId, id) {
    const project = projectRepository.get(tenantId, id);
    if (!project) throw notFound();
    return project;
  },

  // Throws 404 unless the project exists in this tenant.
  assertExists(tenantId, id) {
    if (!projectRepository.exists(tenantId, id)) throw notFound();
  },

  create: (tenantId, body, userId) =>
    projectRepository.create(tenantId, parse(projectSchema, body), userId),

  update(tenantId, id, body) {
    const changes = parse(projectSchema, body, { partial: true });
    const project = projectRepository.update(tenantId, id, changes);
    if (!project) throw notFound();
    return project;
  },

  remove(tenantId, id) {
    if (!projectRepository.remove(tenantId, id)) throw notFound();
  }
};
