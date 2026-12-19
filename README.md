# TenantOS — Multi-Tenant B2B SaaS Architecture

A multi-tenant B2B SaaS starter: each organization gets its own subdomain
(`acme.example.com`), its own users, and its own isolated data.

## What's implemented
- **Tenant resolution** — Express middleware reads the subdomain and looks it up in a master tenant registry.
- **Authentication** — per-tenant email/password login, bcrypt-hashed passwords, signed JWTs, login rate limiting.
- **Tenant-bound tokens** — a token issued for `acme` is rejected on `globex` (403).
- **RBAC** — `member` < `manager` < `admin`, enforced by `requireRole()` middleware.
- **Tenant-scoped data** — sample `projects` resource; every query is keyed by tenant ID.
- **Tasks** — each project has tasks with a status and priority; project lists include progress counts.
- **React frontend** — tenant-aware login, session restore, role-aware dashboard, project task page.
- **Tests + CI** — API tests cover auth, RBAC and cross-tenant isolation; GitHub Actions runs them and builds the frontend.

> Still placeholders: the registry and users are in-memory demo data and there are no real
> database connections yet. Replace `masterTenantRegistry.js`, `demoUsers.js`,
> `projectStore.js` and `taskStore.js` with per-tenant DB access next.

## Structure
```
backend/
  src/
    app.js                 Express app factory (used by server + tests)
    server.js              Starts the HTTP server
    config/                env, roles, master tenant registry
    middleware/            resolveTenant, requireTenant, authenticate, authorize, rateLimit
    routes/                auth, projects, tasks
    data/                  demo users, in-memory per-tenant project and task stores
  tests/                   api.test.js, tasks.test.js
frontend/
  src/
    pages/                 Login, Dashboard, Project
    components/            Progress bar
    lib/                   api client, tenant-from-host helper
    auth.jsx               Auth context + role helper
```

## Run locally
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
Password for all: `Password123!`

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
- Remove `demoUsers.js` and the demo-credentials hint in `Login.jsx`.
- Use a shared store (e.g. Redis) for rate limiting when running multiple instances.
