# TenantOS — Multi-Tenant B2B SaaS Architecture

A multi-tenant B2B SaaS starter: each organization gets its own subdomain
(`acme.example.com`), its own users, and its own isolated data.

## What's implemented
- **Tenant resolution** — Express middleware reads the subdomain and looks it up in a master tenant registry.
- **Authentication** — per-tenant email/password login, bcrypt-hashed passwords, signed JWTs, login rate limiting.
- **Tenant-bound tokens** — a token issued for `acme` is rejected on `globex` (403).
- **RBAC** — `member` < `manager` < `admin`, enforced by `requireRole()` middleware.
- **A database per tenant** — each tenant has its own SQLite file with versioned migrations, using Node's built-in driver.
- **Tasks** — each project has tasks with a status and priority; project lists include progress counts.
- **Team management** — admins add and remove people and change roles; changes apply to open sessions at once.
- **Password changes** — anyone can change their own password, which signs out their other sessions.
- **React frontend** — tenant-aware login, session restore, role-aware dashboard, project, team and account pages.
- **Tests + CI** — API tests cover auth, RBAC and cross-tenant isolation; GitHub Actions runs them and builds the frontend.

> Still a placeholder: the tenant list is hard-coded in `masterTenantRegistry.js`.

## Structure
```
backend/
  src/
    app.js                 Express app factory (used by server + tests)
    server.js              Starts the HTTP server
    config/                env, roles, master tenant registry
    middleware/            resolveTenant, requireTenant, authenticate, authorize, rateLimit, asyncHandler
    routes/                auth, projects, tasks, users
    lib/                   shared input validation
    scripts/               createUser command
    data/                  database connections + migrations, stores, demo users
  tests/                   api, tasks and users tests
  data/                    tenant databases (created on first use, not committed)
frontend/
  src/
    pages/                 Login, Dashboard, Project, Team, Account
    components/            Layout (navigation + sign-in check), Progress bar
    lib/                   api client, tenant-from-host helper
    auth.jsx               Auth context + role helper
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
| GET | `/api/auth/me` | signed in |
| POST | `/api/auth/password` | signed in |
| GET, POST | `/api/users` | admin |
| PATCH, DELETE | `/api/users/:id` (not yourself) | admin |
| GET | `/api/projects?search=&sort=` (both optional; sort: `oldest`, `newest`, `name`) | member+ |
| GET | `/api/projects/:id` | member+ |
| POST | `/api/projects` | manager+ |
| PATCH | `/api/projects/:id` | manager+ |
| DELETE | `/api/projects/:id` (also deletes its tasks) | admin |
| GET | `/api/projects/:id/tasks?status=` (optional: `todo`, `in_progress`, `done`) | member+ |
| POST | `/api/projects/:id/tasks` | member+ |
| PATCH | `/api/projects/:id/tasks/:taskId` | member+ |
| DELETE | `/api/projects/:id/tasks/:taskId` | manager+ |

For tools without wildcard DNS (curl, Postman) send an `X-Tenant: acme` header.
This override is **disabled when `NODE_ENV=production`**.

## Production notes
- Set `JWT_SECRET` (the server refuses to start in production without it) and `BASE_DOMAIN`.
- Demo users are not created when `NODE_ENV=production`. Add the first admin of each tenant with
  `NEW_USER_PASSWORD=... npm run create-user -- acme you@company.com "Your Name" admin`.
- Keep `DATA_DIR` on a persistent disk and back it up; it holds all tenant data.
- Remove the demo-credentials hint in `Login.jsx`.
- Use a shared store (e.g. Redis) for rate limiting when running multiple instances.
