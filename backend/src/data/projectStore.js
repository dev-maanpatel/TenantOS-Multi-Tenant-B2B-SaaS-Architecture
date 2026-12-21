import { randomUUID } from "node:crypto";
import { getDb } from "./db.js";

// Rows are read in creation order, so "oldest" needs no work.
const sorters = {
  oldest: (projects) => projects,
  newest: (projects) => projects.reverse(),
  name: (projects) =>
    projects.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }))
};

export const PROJECT_SORTS = Object.keys(sorters);

const SELECT = `
  SELECT p.*, COUNT(t.id) AS total, COUNT(CASE WHEN t.status = 'done' THEN 1 END) AS done
  FROM projects p LEFT JOIN tasks t ON t.project_id = p.id`;

const fromRow = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  taskCounts: { total: row.total, done: row.done }
});

export const projectStore = {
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
  create(tenantId, { name, description = "" }, createdBy) {
    const id = randomUUID();
    getDb(tenantId)
      .prepare("INSERT INTO projects (id, name, description, created_by, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id, name, description, createdBy, new Date().toISOString());
    return this.get(tenantId, id);
  },
  // Omitted fields keep their current value.
  update(tenantId, id, { name = null, description = null }) {
    getDb(tenantId)
      .prepare(
        `UPDATE projects SET name = COALESCE(?, name), description = COALESCE(?, description),
         updated_at = ? WHERE id = ?`
      )
      .run(name, description, new Date().toISOString(), id);
    return this.get(tenantId, id);
  },
  // The project's tasks are removed by ON DELETE CASCADE.
  remove: (tenantId, id) =>
    getDb(tenantId).prepare("DELETE FROM projects WHERE id = ?").run(id).changes > 0
};
