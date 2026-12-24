import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import ProjectModal from "../components/ProjectModal.jsx";
import TaskDrawer from "../components/TaskDrawer.jsx";
import { Avatar, EmptyState, ProjectTile, Spinner, StatusTrack } from "../components/ui.jsx";
import { api } from "../lib/api.js";
import { can, formatDue, isOverdue, PRIORITY_LABEL, STATUSES } from "../lib/format.js";
import { useAuth } from "../state/auth.jsx";
import { useConfirm } from "../state/confirm.jsx";
import { useToast } from "../state/toast.jsx";

function TaskCard({ task, assignee, onOpen, onDragStart, onDragEnd, dragging }) {
  return (
    <button type="button" className={`task-card${task.status === "done" ? " is-done" : ""}${dragging ? " dragging" : ""}`}
      draggable onDragStart={(e) => onDragStart(e, task)} onDragEnd={onDragEnd} onClick={() => onOpen(task)}>
      <span className="title">{task.title}</span>
      <span className="task-card-meta">
        <span className={`badge priority-${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
        {task.dueDate && (
          <span className={`due${isOverdue(task) ? " overdue" : ""}`}><Icon name="calendar" size={12} />{formatDue(task.dueDate)}</span>
        )}
        {task.description && <span className="desc-hint" title="Has a description"><Icon name="align-left" size={13} /></span>}
        <Avatar person={assignee} size="sm" />
      </span>
    </button>
  );
}

function QuickAdd({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");

  async function submit(event) {
    event?.preventDefault();
    if (!title.trim()) return;
    if (await onAdd(title.trim())) setTitle("");
  }

  if (!open) {
    return <button className="add-task-btn" onClick={() => setOpen(true)}><Icon name="plus" size={15} />Add task</button>;
  }
  return (
    <form className="quick-add" onSubmit={submit}>
      <textarea className="textarea" value={title} autoFocus maxLength={200} placeholder="What needs doing?"
        aria-label="New task title" onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
          if (e.key === "Escape") { setOpen(false); setTitle(""); }
        }} />
      <div className="quick-add-actions">
        <button className="btn btn-primary btn-sm">Add task</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOpen(false); setTitle(""); }}>Cancel</button>
      </div>
    </form>
  );
}

export default function ProjectBoard() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [failure, setFailure] = useState(null);
  const [search, setSearch] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [overColumn, setOverColumn] = useState(null);
  const [editingProject, setEditingProject] = useState(false);

  useEffect(() => {
    let stale = false;
    setProject(null);
    setFailure(null);
    Promise.all([api(`/projects/${id}`), api(`/projects/${id}/tasks`), api("/members")])
      .then(([p, t, m]) => {
        if (stale) return;
        setProject(p.project);
        setTasks(t.tasks);
        setMembers(m.members);
      })
      .catch((e) => !stale && setFailure(e));
    return () => { stale = true; };
  }, [id]);

  const byId = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members]);
  const openTaskId = params.get("task");
  const openTask = tasks.find((t) => t.id === openTaskId);

  const openDrawer = (task) => setParams({ task: task.id });
  const closeDrawer = () => setParams({}, { replace: true });

  if (failure) {
    return (
      <div className="page">
        <div className="card">
          <EmptyState icon="folder" title={failure.status === 404 ? "Project not found" : "Couldn't load this project"}
            action={<Link to="/projects" className="btn btn-secondary"><Icon name="chevron-left" size={16} />All projects</Link>}>
            {failure.status === 404 ? "It may have been deleted, or the link is wrong." : failure.message}
          </EmptyState>
        </div>
      </div>
    );
  }
  if (!project) return <div className="center-screen" style={{ minHeight: "60vh" }}><Spinner /></div>;

  // Shows the change at once and undoes it if the server refuses.
  async function updateTask(taskId, changes) {
    const before = tasks;
    setTasks((list) => list.map((t) => (t.id === taskId ? { ...t, ...changes } : t)));
    try {
      const { task } = await api(`/projects/${id}/tasks/${taskId}`, { method: "PATCH", body: changes });
      setTasks((list) => list.map((t) => (t.id === task.id ? task : t)));
    } catch (e) {
      setTasks(before);
      toast.error(e);
    }
  }

  async function addTask(status, title) {
    try {
      const { task } = await api(`/projects/${id}/tasks`, {
        method: "POST",
        body: { title, status, ...(onlyMine && { assigneeId: user.id }) }
      });
      setTasks((list) => [...list, task]);
      return true;
    } catch (e) {
      toast.error(e);
      return false;
    }
  }

  async function deleteTask(task) {
    const ok = await confirm({
      title: "Delete this task?", message: `“${task.title}” will be permanently deleted.`,
      confirmLabel: "Delete task", danger: true
    });
    if (!ok) return;
    try {
      await api(`/projects/${id}/tasks/${task.id}`, { method: "DELETE" });
      setTasks((list) => list.filter((t) => t.id !== task.id));
      closeDrawer();
      toast.success("Task deleted");
    } catch (e) {
      toast.error(e);
    }
  }

  async function deleteProject() {
    const ok = await confirm({
      title: `Delete ${project.name}?`, message: `This permanently deletes the project and all ${tasks.length} of its tasks.`,
      confirmLabel: "Delete project", danger: true
    });
    if (!ok) return;
    try {
      await api(`/projects/${id}`, { method: "DELETE" });
      toast.success(`Deleted ${project.name}`);
      navigate("/projects");
    } catch (e) {
      toast.error(e);
    }
  }

  const term = search.trim().toLowerCase();
  const visible = tasks.filter((t) =>
    (!onlyMine || t.assigneeId === user.id) && (!term || t.title.toLowerCase().includes(term)));
  const counts = Object.fromEntries(STATUSES.map((s) => [s.value, tasks.filter((t) => t.status === s.value).length]));
  const pct = tasks.length ? Math.round((counts.done / tasks.length) * 100) : 0;

  function onDrop(event, status) {
    event.preventDefault();
    setOverColumn(null);
    const task = tasks.find((t) => t.id === event.dataTransfer.getData("text/plain"));
    if (task && task.status !== status) updateTask(task.id, { status });
  }

  return (
    <div className="page wide">
      <header className="page-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow"><Link to="/projects">Projects</Link><Icon name="chevron-right" size={12} /></div>
          <div className="board-header">
            <ProjectTile project={project} size="lg" />
            <div style={{ minWidth: 0 }}>
              <h1>{project.name}</h1>
              {project.description && <p>{project.description}</p>}
            </div>
          </div>
          <div className="board-progress">
            <StatusTrack counts={counts} />
            <span>{pct}% · {counts.done} of {tasks.length} done</span>
          </div>
        </div>
        <div className="actions">
          {can(user, "manager") && (
            <button className="btn btn-secondary" onClick={() => setEditingProject(true)}><Icon name="edit" size={15} />Edit</button>
          )}
          {can(user, "admin") && (
            <button className="btn btn-danger-ghost" onClick={deleteProject} aria-label="Delete project"><Icon name="trash" size={15} /></button>
          )}
        </div>
      </header>

      <div className="toolbar">
        <label className="input-icon">
          <Icon name="search" size={15} />
          <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tasks" aria-label="Filter tasks" />
        </label>
        <div className="segmented" role="group" aria-label="Whose tasks">
          <button aria-pressed={!onlyMine} onClick={() => setOnlyMine(false)}>Everyone</button>
          <button aria-pressed={onlyMine} onClick={() => setOnlyMine(true)}>Assigned to me</button>
        </div>
        <div className="spacer" />
        <span className="subtle small drag-hint">Drag cards between columns to change status</span>
      </div>

      <div className="board">
        {STATUSES.map((column) => {
          const items = visible.filter((t) => t.status === column.value);
          return (
            <section key={column.value} aria-label={column.label}
              className={`column${overColumn === column.value ? " drop-target" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setOverColumn(column.value); }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOverColumn(null)}
              onDrop={(e) => onDrop(e, column.value)}>
              <div className="column-header">
                <span className={`dot ${column.value}`} />
                <h2>{column.label}</h2>
                <span className="count">{items.length}</span>
              </div>
              <div className="column-body">
                {items.map((t) => (
                  <TaskCard key={t.id} task={t} assignee={byId[t.assigneeId]} onOpen={openDrawer}
                    dragging={dragId === t.id}
                    onDragStart={(e, task) => { e.dataTransfer.setData("text/plain", task.id); setDragId(task.id); }}
                    onDragEnd={() => { setDragId(null); setOverColumn(null); }} />
                ))}
                {items.length === 0 && (
                  <div className="column-empty">{term || onlyMine ? "No matching tasks" : "Drop tasks here"}</div>
                )}
                <QuickAdd onAdd={(title) => addTask(column.value, title)} />
              </div>
            </section>
          );
        })}
      </div>

      {openTask && (
        <TaskDrawer task={openTask} members={members} canDelete={can(user, "manager")}
          onChange={(changes) => updateTask(openTask.id, changes)}
          onDelete={() => deleteTask(openTask)} onClose={closeDrawer} />
      )}

      {editingProject && (
        <ProjectModal project={project} onClose={() => setEditingProject(false)}
          onSaved={(saved) => { setProject(saved); setEditingProject(false); toast.success("Project updated"); }} />
      )}
    </div>
  );
}
