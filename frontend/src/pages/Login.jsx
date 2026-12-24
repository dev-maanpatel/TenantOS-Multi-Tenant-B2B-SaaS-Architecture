import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { ErrorNote } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { baseHost, getTenantFromHost, workspaceUrl } from "../lib/tenant.js";
import { useAuth } from "../state/auth.jsx";

// Shown only in development builds: these accounts are never created in production.
const DEMO_ACCOUNTS = {
  acme: ["admin", "manager", "member"],
  globex: ["admin", "member"]
};

function BrandPanel() {
  return (
    <aside className="auth-brand">
      <div className="brand-mark"><span className="logo"><Icon name="layers" size={18} /></span>TenantOS</div>
      <div className="auth-pitch">
        <h2>One platform. Every team in its own workspace.</h2>
        <p>Plan projects, track work and manage access — with each organization's data kept in its own database.</p>
        <div className="auth-points">
          <div><Icon name="database" />A separate database for every workspace</div>
          <div><Icon name="shield" />Role-based access for admins, managers and members</div>
          <div><Icon name="list-checks" />Boards, assignees and due dates for every project</div>
        </div>
      </div>
      <footer>© {new Date().getFullYear()} TenantOS</footer>
    </aside>
  );
}

// On the bare domain: ask which workspace to open.
function WorkspacePicker() {
  const [name, setName] = useState("");
  return (
    <form className="auth-form" onSubmit={(e) => {
      e.preventDefault();
      window.location.href = workspaceUrl(name.trim().toLowerCase());
    }}>
      <header>
        <h1>Find your workspace</h1>
        <p className="muted">Every organization signs in at its own address.</p>
      </header>
      <label className="field">
        <span>Workspace address</span>
        <div className="domain-input">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="acme"
            required pattern="[a-zA-Z0-9-]+" title="Letters, numbers and dashes" autoFocus />
          <span>.{baseHost()}</span>
        </div>
      </label>
      <button className="btn btn-primary btn-lg btn-block">Continue <Icon name="arrow-right" size={16} /></button>
      {import.meta.env.DEV && (
        <div className="demo-accounts">
          <p>Demo workspaces</p>
          <div className="demo-list">
            {Object.keys(DEMO_ACCOUNTS).map((t) => (
              <button key={t} type="button" onClick={() => { window.location.href = workspaceUrl(t); }}>{t}</button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}

export default function Login() {
  const subdomain = getTenantFromHost();
  const { user, login, notice } = useAuth();
  const location = useLocation();
  const [workspace, setWorkspace] = useState(null);
  const [missing, setMissing] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!subdomain) return;
    api("/tenant")
      .then((d) => setWorkspace(d.tenant))
      .catch((e) => e.status === 404 && setMissing(true));
  }, [subdomain]);

  useEffect(() => setError(notice), [notice]);

  if (user) return <Navigate to={location.state?.from ?? "/overview"} replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const name = workspace?.name ?? subdomain;

  return (
    <div className="auth">
      <BrandPanel />
      <main className="auth-panel">
        {!subdomain ? <WorkspacePicker /> : missing ? (
          <div className="auth-form">
            <header>
              <h1>Workspace not found</h1>
              <p className="muted">There is no workspace at <b>{subdomain}.{baseHost()}</b>. Check the address and try again.</p>
            </header>
            <a className="btn btn-secondary btn-lg" href={`${window.location.protocol}//${baseHost()}/`}>
              <Icon name="chevron-left" size={16} />Find your workspace
            </a>
          </div>
        ) : (
          <form className="auth-form" onSubmit={onSubmit}>
            <header>
              <span className="tenant-pill">
                <span className="workspace-logo">{name[0].toUpperCase()}</span>{subdomain}.{baseHost()}
              </span>
              <h1>Sign in to {name}</h1>
              <p className="muted">Use the work email your admin added you with.</p>
            </header>

            <label className="field">
              <span>Work email</span>
              <input className="input" type="email" value={email} required autoComplete="username" autoFocus
                onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
            </label>
            <label className="field">
              <span>Password</span>
              <input className="input" type="password" value={password} required autoComplete="current-password"
                onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </label>

            <ErrorNote error={error} />

            <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>

            {import.meta.env.DEV && DEMO_ACCOUNTS[subdomain] && (
              <div className="demo-accounts">
                <p>Demo accounts · password <span className="mono">Password123!</span></p>
                <div className="demo-list">
                  {DEMO_ACCOUNTS[subdomain].map((role) => (
                    <button key={role} type="button" onClick={() => {
                      setEmail(`${role}@${subdomain}.com`);
                      setPassword("Password123!");
                    }}><Icon name="user" size={12} />{role}</button>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}
      </main>
    </div>
  );
}
