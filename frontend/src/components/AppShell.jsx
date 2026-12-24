import { useEffect, useState } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { can, ROLE_LABEL } from "../lib/format.js";
import { getTenantFromHost } from "../lib/tenant.js";
import { useAuth } from "../state/auth.jsx";
import { useTheme } from "../state/theme.js";
import Icon from "./Icon.jsx";
import { Avatar, Spinner } from "./ui.jsx";

// Sidebar + content frame for every signed-in page. Pages inside it always have a user.
export default function AppShell() {
  const { user, tenant, loading, logout } = useAuth();
  const { resolved, setChoice } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMenuOpen(false), [location.pathname]);

  if (loading) return <div className="center-screen"><Spinner /></div>;
  if (!user) return <Navigate to="/" replace state={{ from: location.pathname + location.search }} />;

  const subdomain = tenant?.subdomain ?? getTenantFromHost();
  const workspaceName = tenant?.name ?? subdomain;

  return (
    <div className="shell">
      <aside className={`sidebar${menuOpen ? " open" : ""}`} aria-label="Sidebar">
        <div className="workspace-switch">
          <span className="workspace-logo">{workspaceName?.[0]?.toUpperCase()}</span>
          <div>
            <strong>{workspaceName}</strong>
            <span className="ws-domain">{subdomain}.tenantos</span>
          </div>
        </div>

        <nav className="nav" aria-label="Main">
          <NavLink to="/overview"><Icon name="home" />Overview</NavLink>
          <NavLink to="/projects"><Icon name="folder" />Projects</NavLink>
        </nav>

        <div className="nav-label">Workspace</div>
        <nav className="nav" aria-label="Workspace">
          {can(user, "admin") && <NavLink to="/team"><Icon name="users" />Team</NavLink>}
          <NavLink to="/account"><Icon name="settings" />Account</NavLink>
        </nav>

        <div className="sidebar-footer">
          <NavLink to="/account" className="user-chip">
            <Avatar person={user} />
            <div>
              <strong>{user.name}</strong>
              <span className="role">{ROLE_LABEL[user.role]}</span>
            </div>
          </NavLink>
          <div className="sidebar-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setChoice(resolved === "dark" ? "light" : "dark")}>
              <Icon name={resolved === "dark" ? "sun" : "moon"} size={15} />
              {resolved === "dark" ? "Light" : "Dark"}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => logout()}>
              <Icon name="logout" size={15} />Sign out
            </button>
          </div>
        </div>
      </aside>
      {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} />}

      <div className="main">
        <header className="mobile-bar">
          <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <strong>{workspaceName}</strong>
        </header>
        <Outlet />
      </div>
    </div>
  );
}
