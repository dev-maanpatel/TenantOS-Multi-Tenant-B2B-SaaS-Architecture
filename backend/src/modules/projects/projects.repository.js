import { randomUUID } from "node:crypto";
import { getDb, setClause } from "../../db/database.js";

// Rows are read in creation order, so "oldest" needs no work.
const sorters = {
  oldest: (projects) => projects,
  newest: (projects) => projects.reverse(),
  name: (projects) =>
    projects.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true })),
  updated: (projects) =>
    projects.sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt))
};

export const PROJECT_SORTS = Object.keys(sorters);

const SELECT = `
  SELECT p.*,
    COUNT(t.id) AS total,
    COUNT(CASE WHEN t.status = 'todo' THEN 1 END) AS todo,
    COUNT(CASE WHEN t.status = 'in_progress' THEN 1 END) AS in_progress,
    COUNT(CASE WHEN t.status = 'done' THEN 1 END) AS done
  FROM projects p LEFT JOIN tasks t ON t.project_id = p.id`;

const fromRow = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  taskCounts: { total: row.total, done: row.done },
  statusCounts: { todo: row.todo, in_progress: row.in_progress, done: row.done }
});

const COLUMNS = { name: "name", description: "description" };

export const projectRepository = {
  // Search and name order run in JS because SQLite only ignores case for ASCII.
  list(tenantId, { search = "", sort = "oldest" } = {}) {
    const term = search.trim().toLowerCase();
    const matches = getDb(tenantId)
      .prepare(`${SELECT} GROUP BY p.seq ORDER BY p.seq`)
      .all()
      .map(fromRow)
      .filter((p) => [p.name, p.description].some((text) => text.toLowerCase().includes(term)));
    return sorters[sort](matches);
  },
  get(tenantId, id) {
    const row = getDb(tenantId).prepare(`${SELECT} WHERE p.id = ? GROUP BY p.seq`).get(id);
    return row ? fromRow(row) : null;
  },
  exists: (tenantId, id) =>
    Boolean(getDb(tenantId).prepare("SELECT 1 FROM projects WHERE id = ?").get(id)),
  count: (tenantId) => getDb(tenantId).prepare("SELECT COUNT(*) AS n FROM projects").get().n,
  create(tenantId, { name, description = "" }, createdBy) {
    const id = randomUUID();
    getDb(tenantId)
      .prepare("INSERT INTO projects (id, name, description, created_by, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id, name, description, createdBy, new Date().toISOString());
    return this.get(tenantId, id);
  },
  // Only the fields present in `changes` are written.
  update(tenantId, id, changes) {
    const { sql, values } = setClause(changes, COLUMNS);
    getDb(tenantId)
      .prepare(`UPDATE projects SET ${sql ? `${sql}, ` : ""}updated_at = ? WHERE id = ?`)
      .run(...values, new Date().toISOString(), id);
    return this.get(tenantId, id);
  },
  // The project's tasks are removed by ON DELETE CASCADE.
  remove: (tenantId, id) =>
    getDb(tenantId).prepare("DELETE FROM projects WHERE id = ?").run(id).changes > 0
};
