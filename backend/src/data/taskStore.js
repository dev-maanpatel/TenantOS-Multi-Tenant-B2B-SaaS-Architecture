import { randomUUID } from "node:crypto";
import { getDb } from "./db.js";

export const TASK_STATUSES = ["todo", "in_progress", "done"];
export const TASK_PRIORITIES = ["low", "medium", "high"];

const fromRow = (row) =>
  row
    ? {
        id: row.id,
        projectId: row.project_id,
        title: row.title,
        status: row.status,
        priority: row.priority,
        createdBy: row.created_by,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }
    : null;

export const taskStore = {
  list: (tenantId, projectId, { status = null } = {}) =>
    getDb(tenantId)
      .prepare("SELECT * FROM tasks WHERE project_id = ? AND status = COALESCE(?, status) ORDER BY seq")
      .all(projectId, status)
      .map(fromRow),
  get: (tenantId, projectId, id) =>
    fromRow(
      getDb(tenantId).prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?").get(id, projectId)
    ),
  create(tenantId, projectId, { title, status = "todo", priority = "medium" }, createdBy) {
    const id = randomUUID();
    getDb(tenantId)
      .prepare(
        `INSERT INTO tasks (id, project_id, title, status, priority, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, projectId, title, status, priority, createdBy, new Date().toISOString());
    return this.get(tenantId, projectId, id);
  },
  // Omitted fields keep their current value.
  update(tenantId, projectId, id, { title = null, status = null, priority = null }) {
    getDb(tenantId)
      .prepare(
        `UPDATE tasks SET title = COALESCE(?, title), status = COALESCE(?, status),
         priority = COALESCE(?, priority), updated_at = ? WHERE id = ? AND project_id = ?`
      )
      .run(title, status, priority, new Date().toISOString(), id, projectId);
    return this.get(tenantId, projectId, id);
  },
  remove: (tenantId, projectId, id) =>
    getDb(tenantId).prepare("DELETE FROM tasks WHERE id = ? AND project_id = ?").run(id, projectId)
      .changes > 0
};
