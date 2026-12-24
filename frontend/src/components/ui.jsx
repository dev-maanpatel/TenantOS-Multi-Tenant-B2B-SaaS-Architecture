import { colorFor, initials } from "../lib/format.js";
import Icon from "./Icon.jsx";

export function Avatar({ person, size = "", title }) {
  if (!person) {
    return <span className={`avatar unassigned ${size}`} title={title ?? "Unassigned"}><Icon name="user" size={12} /></span>;
  }
  return (
    <span className={`avatar ${size}`} style={{ background: colorFor(person.id) }} title={title ?? person.name}>
      {initials(person.name)}
    </span>
  );
}

export function ProjectTile({ project, size = "" }) {
  return (
    <span className={`project-tile ${size}`} style={{ background: colorFor(project.id) }} aria-hidden="true">
      {initials(project.name).slice(0, 1)}
    </span>
  );
}

export function PageHeader({ eyebrow, title, count, description, actions }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}{count != null && <span className="title-count">{count}</span>}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon = "inbox", title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={20} /></div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

// One bar split by status: to do, in progress, done.
export function StatusTrack({ counts, className = "" }) {
  const total = counts.todo + counts.in_progress + counts.done;
  const pct = (n) => (total ? `${(n / total) * 100}%` : "0%");
  return (
    <div className={`progress-track ${className}`} role="img"
      aria-label={`${counts.done} of ${total} done, ${counts.in_progress} in progress`}>
      <span className="done" style={{ width: pct(counts.done) }} />
      <span className="in_progress" style={{ width: pct(counts.in_progress) }} />
      <span className="todo" style={{ width: pct(counts.todo) }} />
    </div>
  );
}

export function RoleBadge({ role }) {
  return <span className={`badge role-${role}`}>{role[0].toUpperCase() + role.slice(1)}</span>;
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <div className="alert" role="alert">
      <Icon name="alert" size={16} />
      <span>{error.message ?? error}</span>
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" aria-label="Loading" />;
}
