import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { can, useAuth } from "../auth.jsx";
import { getTenantFromHost } from "../lib/tenant.js";

export default function Dashboard() {
  const { user, loading, logout } = useAuth();
  const tenant = getTenantFromHost();
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    api("/projects")
      .then((d) => setProjects(d.projects))
      .catch((e) => (e.status === 401 || e.status === 403 ? logout() : setError(e.message)));
  }, [user]);

  if (loading) return <main className="page"><p className="muted">Loading…</p></main>;
  if (!user) return <Navigate to="/" replace />;

  async function addProject(event) {
    event.preventDefault();
    setError("");
    try {
      const { project } = await api("/projects", { method: "POST", body: { name } });
      setProjects((p) => [...p, project]);
      setName("");
    } catch (e) {
      setError(e.message);
    }
  }

  async function removeProject(id) {
    setError("");
    try {
      await api(`/projects/${id}`, { method: "DELETE" });
      setProjects((p) => p.filter((x) => x.id !== id));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <main className="page">
      <section className="panel">
        <header className="panel-head">
          <div>
            <p className="eyebrow">{tenant?.toUpperCase()} WORKSPACE</p>
            <h1>Projects <span className="count">{projects.length}</span></h1>
            <p className="muted">{user.name} · <span className="badge">{user.role}</span></p>
          </div>
          <button className="secondary" onClick={logout}>Sign out</button>
        </header>

        {can(user, "manager") && (
          <form className="inline" onSubmit={addProject}>
            <input value={name} onChange={(e) => setName(e.target.value)}
              placeholder="New project name" required maxLength={120} />
            <button type="submit">Add</button>
          </form>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        {projects.length === 0 ? (
          <p className="muted">No projects yet.</p>
        ) : (
          <ul className="list">
            {projects.map((p) => (
              <li key={p.id}>
                <span>{p.name}</span>
                {can(user, "admin") && (
                  <button className="danger" onClick={() => removeProject(p.id)}>Delete</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
