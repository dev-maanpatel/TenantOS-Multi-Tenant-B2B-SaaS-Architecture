import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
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
  const { user, logout } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");

  useEffect(() => {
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
  }, [id]);

  if (!project) {
    return (
      <>
        <Link to="/dashboard" className="back">← All projects</Link>
        {error
          ? <p className="error" role="alert">{error}</p>
          : <p className="muted">Loading project…</p>}
      </>
    );
  }

  // An expired or revoked session signs out, as it does when the page loads.
  function fail(e) {
    if (e.status === 401) logout();
    else setError(e.message);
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
      fail(e);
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
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }

  function startEdit(task) {
    setError("");
    setEditingId(task.id);
    setDraftTitle(task.title);
  }

  async function saveTitle(event) {
    event.preventDefault();
    const task = tasks.find((t) => t.id === editingId);
    const next = draftTitle.trim();
    // Nothing to send if the title is unchanged.
    if (!task || next === task.title || (await updateTask(task.id, { title: next }))) {
      setEditingId(null);
    }
  }

  async function removeTask({ id: taskId, title: taskTitle }) {
    if (!window.confirm(`Delete the task "${taskTitle}"?`)) return;
    setError("");
    try {
      await api(`/projects/${id}/tasks/${taskId}`, { method: "DELETE" });
      setTasks((t) => t.filter((x) => x.id !== taskId));
    } catch (e) {
      fail(e);
    }
  }

  const countOf = (status) => tasks.filter((t) => t.status === status).length;
  const visible = filter === "all" ? tasks : tasks.filter((t) => t.status === filter);
  const filters = [["all", "All", tasks.length]].concat(
    Object.entries(STATUSES).map(([value, label]) => [value, label, countOf(value)])
  );

  return (
    <>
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
              {editingId === t.id ? (
                <form className="inline edit" onSubmit={saveTitle}
                  onKeyDown={(e) => e.key === "Escape" && setEditingId(null)}>
                  <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)}
                    aria-label="Task title" required maxLength={200} autoFocus />
                  <button type="submit" className="small">Save</button>
                  <button type="button" className="secondary small"
                    onClick={() => setEditingId(null)}>Cancel</button>
                </form>
              ) : (
                <>
                  <div className="project-info">
                    <span className={t.status === "done" ? "task-done" : undefined}>{t.title}</span>
                    <p><span className={`priority ${t.priority}`}>{PRIORITIES[t.priority]} priority</span></p>
                  </div>
                  <div className="actions">
                    <select value={t.priority} aria-label={`Priority of ${t.title}`}
                      onChange={(e) => updateTask(t.id, { priority: e.target.value })}>
                      <Options labels={PRIORITIES} />
                    </select>
                    <select value={t.status} aria-label={`Status of ${t.title}`}
                      onChange={(e) => updateTask(t.id, { status: e.target.value })}>
                      <Options labels={STATUSES} />
                    </select>
                    <button className="secondary small" aria-label={`Rename ${t.title}`}
                      onClick={() => startEdit(t)}>Edit</button>
                    {can(user, "manager") && (
                      <button className="danger" aria-label={`Delete ${t.title}`}
                        onClick={() => removeTask(t)}>Delete</button>
                    )}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
