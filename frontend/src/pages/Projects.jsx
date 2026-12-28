import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import ProjectModal from "../components/ProjectModal.jsx";
import { EmptyState, ErrorNote, PageHeader, ProjectTile, StatusTrack } from "../components/ui.jsx";
import { useResource } from "../hooks/useResource.js";
import { api } from "../lib/api.js";
import { can, plural, timeAgo } from "../lib/format.js";
import { useAuth } from "../state/auth.jsx";
import { useConfirm } from "../state/confirm.jsx";
import { useToast } from "../state/toast.jsx";

const SORTS = [
  { value: "updated", label: "Recently updated" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A–Z" }
];

const VIEW_KEY = "tenantos_projects_view";
const VIEWS = [
  { value: "grid", label: "Grid" },
  { value: "list", label: "List" }
];

function ProjectActions({ project: p, canEdit, canDelete, onEdit, onDelete }) {
  return (
    <div className="card-actions">
      {canEdit && (
        <button className="icon-btn" onClick={() => onEdit(p)} aria-label={`Edit ${p.name}`}><Icon name="edit" size={15} /></button>
      )}
      {canDelete && (
        <button className="icon-btn danger" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`}><Icon name="trash" size={15} /></button>
      )}
    </div>
  );
}

function ProjectRow(props) {
  const p = props.project;
  return (
    <article className="project-list-row">
      <ProjectTile project={p} size="sm" />
      <div style={{ minWidth: 0 }}>
        <h3><Link to={`/projects/${p.id}`}>{p.name}</Link></h3>
        {p.description && <p className="desc">{p.description}</p>}
      </div>
      <StatusTrack counts={p.statusCounts} />
      <span>{p.taskCounts.total ? `${p.taskCounts.done}/${p.taskCounts.total} done` : "No tasks yet"}</span>
      <span className="when">{timeAgo(p.updatedAt ?? p.createdAt)}</span>
      <ProjectActions {...props} />
    </article>
  );
}

function ProjectCard(props) {
  const p = props.project;
  const pct = p.taskCounts.total ? Math.round((p.taskCounts.done / p.taskCounts.total) * 100) : 0;
  return (
    <article className="card project-card">
      <div className="project-card-top">
        <ProjectTile project={p} />
        <ProjectActions {...props} />
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <h3><Link to={`/projects/${p.id}`}>{p.name}</Link></h3>
        {p.description ? <p className="desc">{p.description}</p> : <p className="desc subtle">No description</p>}
      </div>
      <div className="project-card-foot">
        <StatusTrack counts={p.statusCounts} />
        <div className="row">
          <span>{p.taskCounts.total ? <><b>{pct}%</b> · {p.taskCounts.done}/{p.taskCounts.total} done</> : "No tasks yet"}</span>
          <span>{timeAgo(p.updatedAt ?? p.createdAt)}</span>
        </div>
      </div>
    </article>
  );
}

function SkeletonGrid() {
  return Array.from({ length: 6 }, (_, i) => (
    <div key={i} className="card project-card" aria-hidden="true">
      <span className="skeleton" style={{ width: 38, height: 38, borderRadius: 10 }} />
      <span className="skeleton" style={{ width: "60%", height: 16 }} />
      <span className="skeleton" style={{ width: "90%", height: 12 }} />
      <span className="skeleton" style={{ width: "100%", height: 6, marginTop: "auto" }} />
    </div>
  ));
}

export default function Projects() {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("updated");
  const [editing, setEditing] = useState(null); // null | "new" | project
  const [view, setView] = useState(() => (localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"));
  const term = search.trim();
  const { data, setData, error, loading, reload } = useResource("/projects", {
    query: { search: term, sort },
    delay: term ? 250 : 0
  });
  const projects = data?.projects ?? [];
  const isManager = can(user, "manager");

  function changeView(next) {
    localStorage.setItem(VIEW_KEY, next);
    setView(next);
  }

  async function remove(project) {
    const ok = await confirm({
      title: `Delete ${project.name}?`,
      message: `This permanently deletes the project and ${plural(project.taskCounts.total, "task")}. This can't be undone.`,
      confirmLabel: "Delete project",
      danger: true
    });
    if (!ok) return;
    try {
      await api(`/projects/${project.id}`, { method: "DELETE" });
      setData((d) => ({ ...d, projects: d.projects.filter((x) => x.id !== project.id) }));
      toast.success(`Deleted ${project.name}`);
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <div className="page">
      <PageHeader title="Projects" count={data ? projects.length : null}
        description="Every project in the workspace, with progress at a glance."
        actions={isManager && (
          <button className="btn btn-primary" onClick={() => setEditing("new")}><Icon name="plus" size={16} />New project</button>
        )} />

      <div className="toolbar">
        <label className="input-icon">
          <Icon name="search" size={15} />
          <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects" aria-label="Search projects" maxLength={120} />
        </label>
        <div className="spacer" />
        <div className="segmented" role="group" aria-label="Layout">
          {VIEWS.map((v) => (
            <button key={v.value} aria-pressed={view === v.value} onClick={() => changeView(v.value)}>
              <Icon name={v.value} size={14} />{v.label}
            </button>
          ))}
        </div>
        <select className="select" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort projects">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      <ErrorNote error={error} />

      {!data && loading ? (
        <div className="project-grid"><SkeletonGrid /></div>
      ) : projects.length === 0 ? (
        <div className="card">
          {term ? (
            <EmptyState icon="search" title="No matching projects">Nothing matches “{term}”. Try another search.</EmptyState>
          ) : (
            <EmptyState icon="folder" title="No projects yet"
              action={isManager && <button className="btn btn-primary" onClick={() => setEditing("new")}><Icon name="plus" size={16} />Create the first project</button>}>
              {isManager ? "Create a project to start planning work with your team." : "When a manager creates a project, it will show up here."}
            </EmptyState>
          )}
        </div>
      ) : view === "list" ? (
        <div className="card project-list">
          {projects.map((p) => (
            <ProjectRow key={p.id} project={p} canEdit={isManager} canDelete={can(user, "admin")}
              onEdit={setEditing} onDelete={remove} />
          ))}
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} canEdit={isManager} canDelete={can(user, "admin")}
              onEdit={setEditing} onDelete={remove} />
          ))}
          {isManager && !term && (
            <button className="new-card" onClick={() => setEditing("new")}><Icon name="plus" size={20} />New project</button>
          )}
        </div>
      )}

      {editing && (
        <ProjectModal project={editing === "new" ? null : editing} onClose={() => setEditing(null)}
          onSaved={(saved) => {
            toast.success(editing === "new" ? `Created ${saved.name}` : "Project updated");
            setEditing(null);
            reload();
          }} />
      )}
    </div>
  );
}
