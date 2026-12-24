// Append new steps to change the schema; never edit one that has shipped.
// PRAGMA user_version records how many steps a database has already run.
export const migrations = [
  // 1: users, projects, tasks
  `CREATE TABLE users (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     id TEXT NOT NULL UNIQUE,
     email TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     role TEXT NOT NULL CHECK (role IN ('member', 'manager', 'admin')),
     password_hash TEXT NOT NULL,
     token_version INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL
   );
   CREATE TABLE projects (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     id TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     created_by TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT
   );
   CREATE TABLE tasks (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     id TEXT NOT NULL UNIQUE,
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done')),
     priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
     created_by TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT
   );
   CREATE INDEX tasks_by_project ON tasks(project_id);`,

  // 2: task details, assignee (cleared when the person is removed) and due date
  `ALTER TABLE tasks ADD COLUMN description TEXT NOT NULL DEFAULT '';
   ALTER TABLE tasks ADD COLUMN assignee_id TEXT REFERENCES users(id) ON DELETE SET NULL;
   ALTER TABLE tasks ADD COLUMN due_date TEXT;
   CREATE INDEX tasks_by_assignee ON tasks(assignee_id);`
];
