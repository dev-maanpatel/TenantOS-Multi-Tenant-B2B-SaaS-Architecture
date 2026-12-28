import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { EmptyState, ErrorNote, PageHeader, ProjectTile, StatusTrack } from "../components/ui.jsx";
import { useResource } from "../hooks/useResource.js";
import { formatDue, greeting, isOverdue, plural, PRIORITY_LABEL, STATUS_LABEL, timeAgo } from "../lib/format.js";
import { useAuth } from "../state/auth.jsx";

function Stat({ label, value, note, tone = "" }) {
  return (
    <div className={`stat ${tone}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value ?? <span className="skeleton" style={{ display: "block", width: 48, height: 34 }} />}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}

function TaskGroup({ title, tasks, className = "" }) {
  if (tasks.length === 0) return null;
  return (
    <div className={`task-group ${className}`}>
      <h3>{title}<span>{tasks.length}</span></h3>
      <div className="task-rows">
        {tasks.map((t) => (
          <Link key={t.id} to={`/projects/${t.projectId}?task=${t.id}`} className="task-row">
            <span className={`dot ${t.status}`} title={STATUS_LABEL[t.status]} />
            <div style={{ minWidth: 0 }}>
              <strong>{t.title}</strong>
              <span className="subtle">{t.projectName}</span>
            </div>
            <div className="meta">
              <span className={`badge priority-${t.priority}`}>{PRIORITY_LABEL[t.priority]}</span>
              {t.dueDate && (
                <span className={`due${isOverdue(t) ? " overdue" : ""}`}>
                  <Icon name="calendar" size={12} />{formatDue(t.dueDate)}
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function Overview() {
  const { user } = useAuth();
  const { data, error } = useResource("/overview");
  const stats = data?.stats;
  const myTasks = data?.myTasks ?? [];
  const open = stats ? stats.tasks.todo + stats.tasks.in_progress : null;
  const completion = stats?.tasks.total ? Math.round((stats.tasks.done / stats.tasks.total) * 100) : 0;
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="page">
      <PageHeader eyebrow={today} title={`${greeting()}, ${user.name.split(" ")[0]}`}
        description="Here's where things stand across your workspace." />

      <ErrorNote error={error} />

      <div className="stats">
        <Stat label="Projects" value={stats?.projects}
          note={stats && plural(stats.members, "person", "people") + " in the workspace"} />
        <Stat label="Open tasks" value={open}
          note={stats && `${stats.tasks.in_progress} in progress`} />
        <Stat label="Overdue" value={stats?.overdue} tone={stats?.overdue ? "danger" : ""}
          note={stats && (stats.overdue ? "Past their due date" : "Nothing overdue")} />
        <Stat label="Assigned to you" value={stats?.assignedToMe}
          note={stats && `${completion}% of all tasks done`} />
      </div>

      <div className="overview-grid">
        <div>
          <section className="card">
            <div className="card-header">
              <h2>Your open tasks</h2>
              <span className="subtle small">{data && plural(data.myTasks.length, "task")}</span>
            </div>
            <div className="card-body" style={{ padding: "8px 0 4px" }}>
              {data && data.myTasks.length === 0 ? (
                <EmptyState icon="check-circle" title="You're all caught up">
                  Tasks assigned to you will show up here, soonest due first.
                </EmptyState>
              ) : (
                <>
                  <TaskGroup title="Overdue" className="overdue" tasks={myTasks.filter(isOverdue)} />
                  <TaskGroup title="Up next" tasks={myTasks.filter((t) => !isOverdue(t))} />
                </>
              )}
            </div>
          </section>
        </div>

        <div>
          <section className="card">
            <div className="card-header"><h2>Work by status</h2><span className="subtle small">{completion}% done</span></div>
            <div className="card-body">
              <StatusTrack className="big-track"
                counts={stats?.tasks ?? { todo: 0, in_progress: 0, done: 0 }} />
              <div className="legend">
                <div><span className="dot todo" />To do<b>{stats?.tasks.todo ?? "–"}</b></div>
                <div><span className="dot in_progress" />In progress<b>{stats?.tasks.in_progress ?? "–"}</b></div>
                <div><span className="dot done" />Done<b>{stats?.tasks.done ?? "–"}</b></div>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Recently active projects</h2>
              <Link to="/projects" className="btn btn-ghost btn-sm">View all<Icon name="chevron-right" size={14} /></Link>
            </div>
            <div className="card-body" style={{ padding: "8px 0 6px" }}>
              {data && data.recentProjects.length === 0 ? (
                <EmptyState icon="folder" title="No projects yet">Projects your team creates will appear here.</EmptyState>
              ) : (
                <div className="project-rows">
                  {(data?.recentProjects ?? []).map((p) => {
                    const pct = p.taskCounts.total ? Math.round((p.taskCounts.done / p.taskCounts.total) * 100) : 0;
                    return (
                      <Link key={p.id} to={`/projects/${p.id}`} className="project-row">
                        <ProjectTile project={p} size="sm" />
                        <div>
                          <strong>{p.name}</strong>
                          <StatusTrack counts={p.statusCounts} />
                        </div>
                        <span className="pct" title={`Updated ${timeAgo(p.updatedAt ?? p.createdAt)}`}>{pct}%</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
