import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { can, useAuth } from "../auth.jsx";
import { getTenantFromHost } from "../lib/tenant.js";
import Progress from "../components/Progress.jsx";

export default function Dashboard() {
  const { user, loading, logout } = useAuth();
  const tenant = getTenantFromHost();
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ name: "", description: "" });
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("oldest");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!user) return;
    let stale = false;
    const term = search.trim();
    // Wait for a pause in typing, and ignore responses to outdated searches.
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ sort });
      if (term) query.set("search", term);
      api(`/projects?${query}`)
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
  }, [user, search, sort, refresh]);

  if (loading) return <main className="page"><p className="muted">Loading…</p></main>;
  if (!user) return <Navigate to="/" replace />;

  async function addProject(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/projects", { method: "POST", body: { name, description } });
      setRefresh((n) => n + 1); // Reload so the new project lands in sorted position.
      setName("");
      setDescription("");
      setSearch("");
    } catch (e) {
      setError(e.message);
    }
  }

  function startEdit(project) {
    setError("");
    setEditingId(project.id);
    setDraft({ name: project.name, description: project.description });
  }

  async function saveEdit(event) {
    event.preventDefault();
    setError("");
    try {
      const { project } = await api(`/projects/${editingId}`, {
        method: "PATCH",
        body: draft
      });
      setProjects((p) => p.map((x) => (x.id === project.id ? project : x)));
      setRefresh((n) => n + 1);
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
              placeholder="New project name" aria-label="New project name" required maxLength={120} />
            <input value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)" aria-label="New project description" maxLength={1000} />
            <button type="submit">Add</button>
          </form>
        )}

        <div className="filters">
          <input type="search" value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects" aria-label="Search projects" maxLength={120} />
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort projects">
            <option value="oldest">Oldest first</option>
            <option value="newest">Newest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>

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
                  <form className="inline edit" onSubmit={saveEdit}
                    onKeyDown={(e) => e.key === "Escape" && setEditingId(null)}>
                    <input value={draft.name}
                      onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                      aria-label="Project name" required maxLength={120} autoFocus />
                    <input value={draft.description}
                      onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                      placeholder="Description (optional)" aria-label="Project description"
                      maxLength={1000} />
                    <button type="submit" className="small">Save</button>
                    <button type="button" className="secondary small"
                      onClick={() => setEditingId(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <div className="project-info">
                      <Link to={`/projects/${p.id}`}>{p.name}</Link>
                      {p.description && <p className="muted">{p.description}</p>}
                      <Progress {...p.taskCounts} />
                    </div>
                    <div className="actions">
                      {can(user, "manager") && (
                        <button className="secondary small" onClick={() => startEdit(p)}>Edit</button>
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
