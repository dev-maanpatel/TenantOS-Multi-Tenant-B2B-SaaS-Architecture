import { randomUUID } from "node:crypto";

export const TASK_STATUSES = ["todo", "in_progress", "done"];
export const TASK_PRIORITIES = ["low", "medium", "high"];

// In-memory tasks, keyed by tenant and then project, so a project ID from one
// tenant never reaches another tenant's tasks.
const byTenant = new Map();

// Read-only lookup: returns undefined instead of creating empty buckets.
const find = (tenantId, projectId) => byTenant.get(tenantId)?.get(projectId);

function bucket(tenantId, projectId) {
  if (!byTenant.has(tenantId)) byTenant.set(tenantId, new Map());
  const projects = byTenant.get(tenantId);
  if (!projects.has(projectId)) projects.set(projectId, new Map());
  return projects.get(projectId);
}

export const taskStore = {
  list(tenantId, projectId, { status } = {}) {
    const tasks = [...(find(tenantId, projectId)?.values() ?? [])];
    return status ? tasks.filter((t) => t.status === status) : tasks;
  },
  counts(tenantId, projectId) {
    const tasks = this.list(tenantId, projectId);
    return { total: tasks.length, done: tasks.filter((t) => t.status === "done").length };
  },
  create(tenantId, projectId, { title, status = "todo", priority = "medium" }, createdBy) {
    const task = {
      id: randomUUID(),
      projectId,
      title,
      status,
      priority,
      createdBy,
      createdAt: new Date().toISOString()
    };
    bucket(tenantId, projectId).set(task.id, task);
    return task;
  },
  update(tenantId, projectId, id, changes) {
    const task = find(tenantId, projectId)?.get(id);
    if (!task) return null;
    Object.assign(task, changes, { updatedAt: new Date().toISOString() });
    return task;
  },
  remove: (tenantId, projectId, id) => find(tenantId, projectId)?.delete(id) ?? false,
  removeProject: (tenantId, projectId) => byTenant.get(tenantId)?.delete(projectId) ?? false,
  clear: () => byTenant.clear()
};
