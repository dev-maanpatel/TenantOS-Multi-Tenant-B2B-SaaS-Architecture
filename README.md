# TenantOS — Multi-Tenant B2B SaaS Architecture

A multi-tenant B2B SaaS starter: each organization gets its own subdomain
(`acme.example.com`), its own users, and its own isolated data.

## What's implemented
- **Tenant resolution**: middleware reads the subdomain and looks it up in the tenant registry.
- **Authentication**: per-tenant email and password login, bcrypt-hashed passwords, signed JWTs and login rate limiting.
- **Tenant-bound tokens**: a token issued for `acme` is rejected on `globex` (403).
- **RBAC**: `member` < `manager` < `admin`, enforced by `requireRole()` middleware.
- **A database per tenant**: each tenant has its own SQLite file with versioned migrations, using Node's built-in driver.
- **Projects and tasks**: a Kanban board per project. Tasks have a status, priority, description, assignee and due date.
- **Overview**: one request returns workspace totals, overdue work, your open tasks and recently active projects.
- **Team management**: admins add and remove people and change roles, and changes apply to open sessions at once.
- **Account**: everyone can rename themselves and change their password. A password change signs out their other sessions.
- **Frontend**: React app with a sidebar shell, light and dark themes, a drag-and-drop board, a task drawer, toasts and confirm dialogs.
- **Tests and CI**: API tests cover auth, RBAC, validation, migrations and cross-tenant isolation. GitHub Actions runs them and builds the frontend.

> Still a placeholder: the tenant list is hard-coded in `backend/src/config/tenants.js`.

## Architecture
The backend is split into feature modules. Each module has the same three layers:

- **routes** handle HTTP: they pick the tenant and user off the request and return a body.
- **service** holds the business rules and validation, and throws `HttpError` on failure.
- **repository** holds SQL only, always scoped to one tenant's database.

`core/handler.js` turns a route's return value into `{ success: true, ...body }`. `middleware/errorHandler.js`
turns every error into `{ success: false, message }`. `core/validate.js` declares the input schemas.

## Structure
```
backend/
  src/
    app.js                 Express app factory (used by server + tests)
    server.js              Starts the HTTP server
    config/                env, roles, tenant registry
    core/                  HttpError, route handler wrapper, input validation
    db/                    per-tenant connections, migrations, demo users
    middleware/            resolveTenant, requireTenant, authenticate, authorize, rateLimit, errorHandler
    modules/
      auth/                login, profile, password, JWT helpers
      users/               team admin (/api/users) + member directory (/api/members)
      projects/            projects + task counts
      tasks/               tasks inside a project
      overview/            home page summary
    scripts/               createUser command
  tests/                   api, tasks, users, workspace and rate limit tests
  data/                    tenant databases (created on first use, not committed)
frontend/
  src/
    pages/                 Login, Overview, Projects, ProjectBoard, Team, Account
    components/            AppShell, Modal, TaskDrawer, ProjectModal, Icon, ui primitives
    state/                 auth, theme, toasts, confirm dialog
    hooks/                 useResource (load + reload + stale-response guard)
    lib/                   api client, tenant-from-host, formatting helpers
    styles/                tokens (light/dark), base, layout, pages
```

## Run locally
Requires Node.js 22.13 or newer.

```bash
# backend (http://localhost:5000)
cd backend
cp .env.example .env
npm install
npm run dev

# frontend (http://acme.localhost:5173)
cd frontend
npm install
npm run dev
```

Open `http://acme.localhost:5173` (modern browsers resolve `*.localhost` automatically).
The Vite dev server proxies `/api` to the backend and keeps the subdomain in the `Host` header.

### Demo accounts
Password for all: `Password123!`. They are added when a tenant database is first created, except in
production. To start over, stop the backend and delete `backend/data`.

| Tenant | Email | Role |
| --- | --- | --- |
| acme | admin@acme.com | admin |
| acme | manager@acme.com | manager |
| acme | member@acme.com | member |
| globex | admin@globex.com | admin |
| globex | member@globex.com | member |

### Tests
```bash
cd backend && npm test
```

## API
| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/health` | public |
| GET | `/api/tenant` | tenant subdomain required |
| POST | `/api/auth/login` | tenant subdomain required |
| GET, PATCH | `/api/auth/me` (PATCH: `name`) | signed in |
| POST | `/api/auth/password` | signed in |
| GET | `/api/overview` | signed in |
| GET | `/api/members` (id, name, role) | signed in |
| GET, POST | `/api/users` | admin |
| PATCH, DELETE | `/api/users/:id` (not yourself) | admin |
| GET | `/api/projects?search=&sort=` (both optional; sort: `oldest`, `newest`, `name`, `updated`) | member+ |
| GET | `/api/projects/:id` | member+ |
| POST | `/api/projects` | manager+ |
| PATCH | `/api/projects/:id` | manager+ |
| DELETE | `/api/projects/:id` (also deletes its tasks) | admin |
| GET | `/api/projects/:id/tasks?status=` (optional: `todo`, `in_progress`, `done`) | member+ |
| POST | `/api/projects/:id/tasks` (`title`, `description`, `status`, `priority`, `assigneeId`, `dueDate`) | member+ |
| PATCH | `/api/projects/:id/tasks/:taskId` (any of those; `null` clears assignee or due date) | member+ |
| DELETE | `/api/projects/:id/tasks/:taskId` | manager+ |

For tools without wildcard DNS (curl, Postman) send an `X-Tenant: acme` header.
This override is **disabled when `NODE_ENV=production`**.

## Production notes
- Set `JWT_SECRET` (the server refuses to start in production without it) and `BASE_DOMAIN`.
- Demo users are not created when `NODE_ENV=production`. Add the first admin of each tenant with
  `NEW_USER_PASSWORD=... npm run create-user -- acme you@company.com "Your Name" admin`.
- Keep `DATA_DIR` on a persistent disk and back it up; it holds all tenant data.
- The demo-account shortcuts on the sign-in page only appear in development builds.
- Use a shared store (e.g. Redis) for rate limiting when running multiple instances.
