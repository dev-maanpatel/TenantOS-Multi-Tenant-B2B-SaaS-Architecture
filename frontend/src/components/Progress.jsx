export default function Progress({ done, total }) {
  if (total === 0) return null;
  return (
    <div className="progress">
      <progress value={done} max={total} aria-label="Tasks done" />
      <span className="muted">{done} of {total} {total === 1 ? "task" : "tasks"} done</span>
    </div>
  );
}
