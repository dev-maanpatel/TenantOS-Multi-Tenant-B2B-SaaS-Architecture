import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { getTenantFromHost } from "../lib/tenant.js";

export default function Login() {
  const tenant = getTenantFromHost();
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <section className="login-card">
        <p className="eyebrow">TENANTOS WORKSPACE</p>
        <h1>{tenant ? `${tenant} sign in` : "Welcome to TenantOS"}</h1>
        <p className="muted">
          {tenant
            ? `You are accessing the ${tenant} workspace.`
            : "Open your organization's subdomain (e.g. acme.localhost:5173) to sign in."}
        </p>
        <form onSubmit={onSubmit}>
          <label htmlFor="email">Work email</label>
          <input id="email" type="email" value={email} required disabled={!tenant}
            onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} required disabled={!tenant}
            onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" />
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit" disabled={!tenant || busy}>{busy ? "Signing in…" : "Continue"}</button>
        </form>
        {tenant && (
          <small>Demo: admin@{tenant}.com / Password123!</small>
        )}
      </section>
    </main>
  );
}
