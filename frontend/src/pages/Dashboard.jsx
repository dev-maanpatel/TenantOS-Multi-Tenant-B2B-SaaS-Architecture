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
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!user) return;
    let stale = false;
    const term = search.trim();
    // Wait for a pause in typing, and ignore responses to outdated searches.
    const timer = setTimeout(() => {
      api(term ? `/projects?search=${encodeURIComponent(term)}` : "/projects")
        .then((d) => !stale && setProjects(d.projects))
        .catch((e) => {
          if (stale) return;
          if (e.status === 401 || e.status === 403) logout();
          else setError(e.message);
        });
    }, term ? 250 : 0);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [user, search]);

  if (loading) return <main className="page"><p className="muted">Loading…</p></main>;
  if (!user) return <Navigate to="/" replace />;

  async function addProject(event) {
    event.preventDefault();
    setError("");
    try {
      const { project } = await api("/projects", { method: "POST", body: { name } });
      setProjects((p) => [...p, project]);
      setName("");
      setSearch("");
    } catch (e) {
      setError(e.message);
    }
  }

  function startEdit(project) {
    setError("");
    setEditingId(project.id);
    setDraft(project.name);
  }

  async function saveEdit(event) {
    event.preventDefault();
    setError("");
    try {
      const { project } = await api(`/projects/${editingId}`, {
        method: "PATCH",
        body: { name: draft }
      });
      setProjects((p) => p.map((x) => (x.id === project.id ? project : x)));
      setEditingId(null);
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

        <input type="search" className="search" value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects" aria-label="Search projects" maxLength={120} />

        {error && <p className="error" role="alert">{error}</p>}

        {projects.length === 0 ? (
          <p className="muted">
            {search.trim() ? "No projects match your search." : "No projects yet."}
          </p>
        ) : (
          <ul className="list">
            {projects.map((p) => (
              <li key={p.id}>
                {editingId === p.id ? (
                  <form className="inline edit" onSubmit={saveEdit}>
                    <input value={draft} onChange={(e) => setDraft(e.target.value)}
                      aria-label="Project name" required maxLength={120} autoFocus
                      onKeyDown={(e) => e.key === "Escape" && setEditingId(null)} />
                    <button type="submit" className="small">Save</button>
                    <button type="button" className="secondary small"
                      onClick={() => setEditingId(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <span>{p.name}</span>
                    <div className="actions">
                      {can(user, "manager") && (
                        <button className="secondary small" onClick={() => startEdit(p)}>Rename</button>
                      )}
                      {can(user, "admin") && (
                        <button className="danger" onClick={() => removeProject(p.id)}>Delete</button>
                      )}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
