import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api } from "../lib/api.js";
import { can, useAuth } from "../auth.jsx";
import Progress from "../components/Progress.jsx";

const STATUSES = { todo: "To do", in_progress: "In progress", done: "Done" };
const PRIORITIES = { low: "Low", medium: "Medium", high: "High" };

function Options({ labels }) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>{label}</option>
  ));
}

export default function Project() {
  const { id } = useParams();
  const { user, loading, logout } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let stale = false;
    setProject(null);
    setError("");
    Promise.all([api(`/projects/${id}`), api(`/projects/${id}/tasks`)])
      .then(([p, t]) => {
        if (stale) return;
        setProject(p.project);
        setTasks(t.tasks);
      })
      .catch((e) => {
        if (stale) return;
        if (e.status === 401 || e.status === 403) logout();
        else setError(e.message);
      });
    return () => {
      stale = true;
    };
  }, [user, id]);

  if (loading) return <main className="page"><p className="muted">Loading…</p></main>;
  if (!user) return <Navigate to="/" replace />;

  if (!project) {
    return (
      <main className="page">
        <section className="panel">
          <Link to="/dashboard" className="back">← All projects</Link>
          {error
            ? <p className="error" role="alert">{error}</p>
            : <p className="muted">Loading project…</p>}
        </section>
      </main>
    );
  }

  async function addTask(event) {
    event.preventDefault();
    setError("");
    try {
      const { task } = await api(`/projects/${id}/tasks`, {
        method: "POST",
        body: { title, priority }
      });
      setTasks((t) => [...t, task]);
      setTitle("");
      setPriority("medium");
    } catch (e) {
      setError(e.message);
    }
  }

  async function updateTask(taskId, changes) {
    setError("");
    try {
      const { task } = await api(`/projects/${id}/tasks/${taskId}`, {
        method: "PATCH",
        body: changes
      });
      setTasks((t) => t.map((x) => (x.id === task.id ? task : x)));
    } catch (e) {
      setError(e.message);
    }
  }

  async function removeTask(taskId) {
    setError("");
    try {
      await api(`/projects/${id}/tasks/${taskId}`, { method: "DELETE" });
      setTasks((t) => t.filter((x) => x.id !== taskId));
    } catch (e) {
      setError(e.message);
    }
  }

  const countOf = (status) => tasks.filter((t) => t.status === status).length;
  const visible = filter === "all" ? tasks : tasks.filter((t) => t.status === filter);
  const filters = [["all", "All", tasks.length]].concat(
    Object.entries(STATUSES).map(([value, label]) => [value, label, countOf(value)])
  );

  return (
    <main className="page">
      <section className="panel">
        <Link to="/dashboard" className="back">← All projects</Link>
        <h1 className="project-title">{project.name}</h1>
        {project.description && <p className="muted">{project.description}</p>}
        <Progress done={countOf("done")} total={tasks.length} />

        <form className="inline" onSubmit={addTask}>
          <input value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="New task" aria-label="New task title" required maxLength={200} />
          <select value={priority} onChange={(e) => setPriority(e.target.value)}
            aria-label="New task priority">
            <Options labels={PRIORITIES} />
          </select>
          <button type="submit">Add</button>
        </form>

        <div className="tabs" role="group" aria-label="Filter tasks by status">
          {filters.map(([value, label, count]) => (
            <button key={value} type="button" className="secondary small"
              aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label} ({count})
            </button>
          ))}
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        {visible.length === 0 ? (
          <p className="muted">
            {tasks.length === 0 ? "No tasks yet. Add the first one above." : "No tasks with this status."}
          </p>
        ) : (
          <ul className="list">
            {visible.map((t) => (
              <li key={t.id}>
                <div className="project-info">
                  <span className={t.status === "done" ? "task-done" : undefined}>{t.title}</span>
                  <p><span className={`priority ${t.priority}`}>{PRIORITIES[t.priority]} priority</span></p>
                </div>
                <div className="actions">
                  <select value={t.status} aria-label={`Status of ${t.title}`}
                    onChange={(e) => updateTask(t.id, { status: e.target.value })}>
                    <Options labels={STATUSES} />
                  </select>
                  {can(user, "manager") && (
                    <button className="danger" aria-label={`Delete ${t.title}`}
                      onClick={() => removeTask(t.id)}>Delete</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
