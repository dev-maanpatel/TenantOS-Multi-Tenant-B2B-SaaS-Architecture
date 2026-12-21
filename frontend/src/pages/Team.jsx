import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { can, useAuth } from "../auth.jsx";

const ROLES = { member: "Member", manager: "Manager", admin: "Admin" };
const EMPTY = { name: "", email: "", password: "", role: "member" };

function RoleOptions() {
  return Object.entries(ROLES).map(([value, label]) => (
    <option key={value} value={value}>{label}</option>
  ));
}

export default function Team() {
  const { user, logout } = useAuth();
  const isAdmin = can(user, "admin");
  const [users, setUsers] = useState([]);
  const [draft, setDraft] = useState(EMPTY);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    let stale = false;
    api("/users")
      .then((d) => !stale && setUsers(d.users))
      .catch((e) => {
        if (stale) return;
        if (e.status === 401 || e.status === 403) logout();
        else setError(e.message);
      });
    return () => {
      stale = true;
    };
  }, [isAdmin]);

  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const field = (key) => ({
    value: draft[key],
    onChange: (e) => setDraft((d) => ({ ...d, [key]: e.target.value }))
  });

  async function addUser(event) {
    event.preventDefault();
    setError("");
    try {
      const { user: added } = await api("/users", { method: "POST", body: draft });
      setUsers((u) => [...u, added]);
      setDraft(EMPTY);
    } catch (e) {
      setError(e.message);
    }
  }

  async function changeRole(id, role) {
    setError("");
    try {
      const { user: changed } = await api(`/users/${id}`, { method: "PATCH", body: { role } });
      setUsers((u) => u.map((x) => (x.id === id ? changed : x)));
    } catch (e) {
      setError(e.message);
    }
  }

  async function removeUser(person) {
    if (!window.confirm(`Remove ${person.name}? They will be signed out and lose access.`)) return;
    setError("");
    try {
      await api(`/users/${person.id}`, { method: "DELETE" });
      setUsers((u) => u.filter((x) => x.id !== person.id));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <h1>Team <span className="count">{users.length}</span></h1>
      <p className="muted">Add people to this workspace and choose what they can do.</p>

      <form className="grid-form" onSubmit={addUser}>
        <input {...field("name")} placeholder="Full name" aria-label="Full name" required maxLength={120} />
        <input {...field("email")} type="email" placeholder="Work email" aria-label="Work email"
          required maxLength={254} autoComplete="off" />
        <input {...field("password")} type="password" placeholder="Temporary password (8+ characters)"
          aria-label="Temporary password" required minLength={8} maxLength={72} autoComplete="new-password" />
        <select {...field("role")} aria-label="Role"><RoleOptions /></select>
        <button type="submit">Add person</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      <ul className="list">
        {users.map((p) => (
          <li key={p.id}>
            <div className="project-info">
              <strong>{p.name}</strong>
              <p className="muted">{p.email}</p>
            </div>
            {p.id === user.id ? (
              <span className="muted">You · <span className="badge">{p.role}</span></span>
            ) : (
              <div className="actions">
                <select value={p.role} aria-label={`Role of ${p.name}`}
                  onChange={(e) => changeRole(p.id, e.target.value)}><RoleOptions /></select>
                <button className="danger" aria-label={`Remove ${p.name}`}
                  onClick={() => removeUser(p)}>Remove</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
