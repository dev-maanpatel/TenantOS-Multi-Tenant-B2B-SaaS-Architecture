import { Navigate, Route, Routes } from "react-router-dom";

function getTenantFromHost() {
  const hostname = window.location.hostname.toLowerCase();
  const parts = hostname.split(".");

  // Supports acme.example.com and acme.localhost for local demos.
  if (parts.length >= 3) return parts[0];
  if (parts.length === 2 && parts[1] === "localhost") return parts[0];
  return null;
}

function TenantLogin() {
  const tenant = getTenantFromHost();

  return (
    <main className="page">
      <section className="login-card">
        <p className="eyebrow">TENANTOS WORKSPACE</p>
        <h1>{tenant ? `${tenant} sign in` : "Welcome to TenantOS"}</h1>
        <p className="muted">
          {tenant
            ? `You are accessing the ${tenant} workspace.`
            : "Open your organization's subdomain to view its login screen."}
        </p>
        <form onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="email">Work email</label>
          <input id="email" type="email" placeholder="you@company.com" />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" placeholder="Enter password" />
          <button type="submit">Continue</button>
        </form>
        <small>Week 1 UI placeholder — authentication is not connected.</small>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<TenantLogin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
