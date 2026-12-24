import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatDue, isOverdue, PRIORITIES, STATUSES, timeAgo } from "../lib/format.js";
import Icon from "./Icon.jsx";
import { useDialogFocus } from "./Modal.jsx";
import { Avatar } from "./ui.jsx";

// Side panel with every detail of one task. Each change is saved as it is made.
export default function TaskDrawer({ task, members, canDelete, onChange, onDelete, onClose }) {
  const ref = useRef(null);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  useDialogFocus(ref, onClose);

  // Follow the task when it changes elsewhere (or another task is opened).
  useEffect(() => setTitle(task.title), [task.id, task.title]);
  useEffect(() => setDescription(task.description), [task.id, task.description]);

  const byId = Object.fromEntries(members.map((m) => [m.id, m]));
  const creator = byId[task.createdBy];

  function saveTitle() {
    const next = title.trim();
    if (!next) setTitle(task.title);
    else if (next !== task.title) onChange({ title: next });
  }

  function saveDescription() {
    if (description.trim() !== task.description) onChange({ description });
  }

  return createPortal(
    <>
      <div className="drawer-layer" onMouseDown={onClose} />
      <aside ref={ref} className="drawer" role="dialog" aria-modal="true" aria-label={`Task: ${task.title}`} tabIndex={-1}>
        <div className="drawer-header">
          <span className="subtle small" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span className={`dot ${task.status}`} />Task
          </span>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>

        <div className="drawer-body">
          <textarea className="task-title-input" rows={2} value={title} maxLength={200} aria-label="Title"
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))} onBlur={saveTitle}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())} />

          <div className="props">
            <label className="label" htmlFor="task-status"><Icon name="circle" size={14} />Status</label>
            <select id="task-status" className="select" value={task.status} onChange={(e) => onChange({ status: e.target.value })}>
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>

            <label className="label" htmlFor="task-priority"><Icon name="flag" size={14} />Priority</label>
            <select id="task-priority" className="select" value={task.priority} onChange={(e) => onChange({ priority: e.target.value })}>
              {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>

            <label className="label" htmlFor="task-assignee"><Icon name="user" size={14} />Assignee</label>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Avatar person={byId[task.assigneeId]} size="sm" />
              <select id="task-assignee" className="select" value={task.assigneeId ?? ""}
                onChange={(e) => onChange({ assigneeId: e.target.value || null })}>
                <option value="">Unassigned</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>

            <label className="label" htmlFor="task-due"><Icon name="calendar" size={14} />Due date</label>
            <div className="date-field">
              <input id="task-due" type="date" className="input" value={task.dueDate ?? ""}
                onChange={(e) => onChange({ dueDate: e.target.value || null })}
                style={isOverdue(task) ? { color: "var(--danger)" } : undefined} />
              {task.dueDate && (
                <button className="icon-btn" onClick={() => onChange({ dueDate: null })} aria-label="Clear due date">
                  <Icon name="x" size={14} />
                </button>
              )}
            </div>
          </div>
          {isOverdue(task) && (
            <div className="alert"><Icon name="clock" size={16} />Overdue — it was due {formatDue(task.dueDate)}.</div>
          )}

          <label className="field">
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Icon name="align-left" size={14} />Description</span>
            <textarea className="textarea" rows={7} value={description} maxLength={5000}
              placeholder="Add details, links or acceptance criteria…"
              onChange={(e) => setDescription(e.target.value)} onBlur={saveDescription} />
          </label>
        </div>

        <div className="drawer-footer">
          <span className="subtle small">
            Created {timeAgo(task.createdAt)}{creator ? ` by ${creator.name}` : ""}
            {task.updatedAt && ` · updated ${timeAgo(task.updatedAt)}`}
          </span>
          {canDelete && (
            <button className="btn btn-danger-ghost btn-sm" onClick={onDelete}><Icon name="trash" size={14} />Delete</button>
          )}
        </div>
      </aside>
    </>,
    document.body
  );
}
