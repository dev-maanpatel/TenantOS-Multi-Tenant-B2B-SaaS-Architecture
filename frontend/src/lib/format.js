export const STATUSES = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" }
];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label]));

export const PRIORITIES = [
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" }
];
export const PRIORITY_LABEL = Object.fromEntries(PRIORITIES.map((p) => [p.value, p.label]));

export const ROLES = [
  { value: "member", label: "Member", help: "Works on tasks" },
  { value: "manager", label: "Manager", help: "Also creates and edits projects, deletes tasks" },
  { value: "admin", label: "Admin", help: "Full access, including people and deleting projects" }
];
export const ROLE_LABEL = Object.fromEntries(ROLES.map((r) => [r.value, r.label]));

const RANK = { member: 1, manager: 2, admin: 3 };
export const can = (user, minimumRole) => (RANK[user?.role] ?? 0) >= RANK[minimumRole];

export function initials(name = "") {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words[0][0] + (words.length > 1 ? words.at(-1)[0] : "")).toUpperCase();
}

// Stable colour per id, so a person or project always looks the same.
const PALETTE = ["#5b4fe0", "#e2459a", "#e5702a", "#1f9d6b", "#2a6fdb", "#9b46d9", "#d4a017", "#139aa8"];
export function colorFor(key = "") {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

// Local calendar date as YYYY-MM-DD (due dates have no time zone).
export function todayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const isOverdue = (task) => Boolean(task.dueDate) && task.status !== "done" && task.dueDate < todayKey();

export function formatDue(dateKey) {
  if (!dateKey) return "";
  const today = todayKey();
  const tomorrow = todayKey(new Date(Date.now() + 86400000));
  if (dateKey === today) return "Today";
  if (dateKey === tomorrow) return "Tomorrow";
  const date = new Date(`${dateKey}T00:00:00`);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
export function timeAgo(iso) {
  if (!iso) return "";
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const steps = [[60, "second"], [60, "minute"], [24, "hour"], [7, "day"], [4.35, "week"], [12, "month"], [Infinity, "year"]];
  let value = seconds;
  for (const [size, unit] of steps) {
    if (Math.abs(value) < size) return relative.format(Math.round(value), unit);
    value /= size;
  }
  return "";
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
