import { Navigate, NavLink, Outlet } from "react-router-dom";
import { can, useAuth } from "../auth.jsx";
import { getTenantFromHost } from "../lib/tenant.js";

// Shared shell for every signed-in page. Pages inside it always have a user.
export default function Layout() {
  const { user, loading, logout } = useAuth();

  if (loading) return <main className="page"><p className="muted">Loading…</p></main>;
  if (!user) return <Navigate to="/" replace />;

  return (
    <>
      <header className="topbar">
        <span className="eyebrow">{getTenantFromHost()?.toUpperCase()} WORKSPACE</span>
        <nav aria-label="Main">
          <NavLink to="/dashboard">Projects</NavLink>
          {can(user, "admin") && <NavLink to="/team">Team</NavLink>}
          <NavLink to="/account">Account</NavLink>
        </nav>
        <span className="muted">{user.name} <span className="badge">{user.role}</span></span>
        <button className="secondary small" onClick={logout}>Sign out</button>
      </header>
      <main className="content">
        <section className="panel">
          <Outlet />
        </section>
      </main>
    </>
  );
}
