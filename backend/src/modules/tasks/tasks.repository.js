import { randomUUID } from "node:crypto";
import { getDb, setClause } from "../../db/database.js";

export const TASK_STATUSES = ["todo", "in_progress", "done"];
export const TASK_PRIORITIES = ["low", "medium", "high"];

const fromRow = (row) =>
  row
    ? {
        id: row.id,
        projectId: row.project_id,
        title: row.title,
        description: row.description,
        status: row.status,
        priority: row.priority,
        assigneeId: row.assignee_id,
        dueDate: row.due_date,
        createdBy: row.created_by,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        ...(row.project_name !== undefined && { projectName: row.project_name })
      }
    : null;

const COLUMNS = {
  title: "title",
  description: "description",
  status: "status",
  priority: "priority",
  assigneeId: "assignee_id",
  dueDate: "due_date"
};

export const taskRepository = {
  list: (tenantId, projectId, { status = null } = {}) =>
    getDb(tenantId)
      .prepare("SELECT * FROM tasks WHERE project_id = ? AND status = COALESCE(?, status) ORDER BY seq")
      .all(projectId, status)
      .map(fromRow),
  get: (tenantId, projectId, id) =>
    fromRow(
      getDb(tenantId).prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?").get(id, projectId)
    ),
  create(tenantId, projectId, input, createdBy) {
    const {
      title, description = "", status = "todo", priority = "medium", assigneeId = null, dueDate = null
    } = input;
    const id = randomUUID();
    getDb(tenantId)
      .prepare(
        `INSERT INTO tasks (id, project_id, title, description, status, priority, assignee_id, due_date,
           created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, projectId, title, description, status, priority, assigneeId, dueDate, createdBy,
        new Date().toISOString());
    return this.get(tenantId, projectId, id);
  },
  // Only the fields present in `changes` are written; null clears assignee or due date.
  update(tenantId, projectId, id, changes) {
    const { sql, values } = setClause(changes, COLUMNS);
    getDb(tenantId)
      .prepare(`UPDATE tasks SET ${sql ? `${sql}, ` : ""}updated_at = ? WHERE id = ? AND project_id = ?`)
      .run(...values, new Date().toISOString(), id, projectId);
    return this.get(tenantId, projectId, id);
  },
  remove: (tenantId, projectId, id) =>
    getDb(tenantId).prepare("DELETE FROM tasks WHERE id = ? AND project_id = ?").run(id, projectId)
      .changes > 0,

  // Workspace-wide numbers for the overview page.
  stats(tenantId, userId, today) {
    return getDb(tenantId)
      .prepare(
        `SELECT
           COUNT(*) AS total,
           COUNT(CASE WHEN status = 'todo' THEN 1 END) AS todo,
           COUNT(CASE WHEN status = 'in_progress' THEN 1 END) AS in_progress,
           COUNT(CASE WHEN status = 'done' THEN 1 END) AS done,
           COUNT(CASE WHEN status != 'done' AND due_date < ? THEN 1 END) AS overdue,
           COUNT(CASE WHEN status != 'done' AND assignee_id = ? THEN 1 END) AS mine
         FROM tasks`
      )
      .get(today, userId);
  },

  // Open tasks assigned to the user, soonest due first (no due date last).
  openAssignedTo: (tenantId, userId, limit) =>
    getDb(tenantId)
      .prepare(
        `SELECT t.*, p.name AS project_name FROM tasks t JOIN projects p ON p.id = t.project_id
         WHERE t.assignee_id = ? AND t.status != 'done'
         ORDER BY t.due_date IS NULL, t.due_date, t.seq LIMIT ?`
      )
      .all(userId, limit)
      .map(fromRow)
};
