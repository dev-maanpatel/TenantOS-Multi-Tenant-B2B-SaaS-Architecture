import { randomUUID } from "node:crypto";

// In-memory, per-tenant store. Every read/write is keyed by tenantId, so one
// tenant can never see another's rows. Swap for per-tenant DB connections later.
const byTenant = new Map();

function bucket(tenantId) {
  if (!byTenant.has(tenantId)) byTenant.set(tenantId, new Map());
  return byTenant.get(tenantId);
}

export const projectStore = {
  // Optional case-insensitive search over name and description.
  list(tenantId, search = "") {
    const projects = [...bucket(tenantId).values()];
    const term = search.trim().toLowerCase();
    if (!term) return projects;
    return projects.filter((p) =>
      [p.name, p.description].some((text) => text.toLowerCase().includes(term))
    );
  },
  get: (tenantId, id) => bucket(tenantId).get(id) || null,
  create(tenantId, { name, description = "" }, createdBy) {
    const project = {
      id: randomUUID(),
      name,
      description,
      createdBy,
      createdAt: new Date().toISOString()
    };
    bucket(tenantId).set(project.id, project);
    return project;
  },
  update(tenantId, id, changes) {
    const project = bucket(tenantId).get(id);
    if (!project) return null;
    Object.assign(project, changes, { updatedAt: new Date().toISOString() });
    return project;
  },
  remove: (tenantId, id) => bucket(tenantId).delete(id),
  clear: () => byTenant.clear()
};
