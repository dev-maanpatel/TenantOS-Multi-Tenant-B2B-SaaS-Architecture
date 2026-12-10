# TenantOS — Week 1 Scaffold

Minimal Week 1 repository scaffold for the TenantOS multi-tenant B2B SaaS project.

## Week 1 scope
- Express middleware reads the tenant subdomain.
- A placeholder master-tenant registry maps subdomains to tenant database configuration.
- React reads `window.location.host` and displays a tenant-specific login heading.
- No real database connections, authentication, RBAC, or production wildcard-DNS setup are included yet.

## Structure
- `backend/` — Express tenant-resolution placeholder
- `frontend/` — React tenant-aware login placeholder

## Run locally
Backend:
```bash
cd backend
npm install
npm run dev
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

For local testing, use `acme.localhost:5173` if your browser resolves wildcard localhost subdomains, or temporarily set the host mapping in your local environment. The backend currently uses a dummy in-memory registry only.
