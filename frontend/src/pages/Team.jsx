import { useState } from "react";
import { Navigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import Modal from "../components/Modal.jsx";
import { Avatar, ErrorNote, PageHeader, RoleBadge } from "../components/ui.jsx";
import { useResource } from "../hooks/useResource.js";
import { api } from "../lib/api.js";
import { can, plural, ROLES } from "../lib/format.js";
import { useAuth } from "../state/auth.jsx";
import { useConfirm } from "../state/confirm.jsx";
import { useToast } from "../state/toast.jsx";

const EMPTY = { name: "", email: "", password: "", role: "member" };

function AddPersonModal({ onClose, onAdded }) {
  const [draft, setDraft] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const field = (key) => ({ value: draft[key], onChange: (e) => setDraft((d) => ({ ...d, [key]: e.target.value })) });

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { user } = await api("/users", { method: "POST", body: draft });
      onAdded(user);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Add a person" description="They can sign in right away with the temporary password you set."
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="person-form" disabled={busy}>{busy ? "Adding…" : "Add person"}</button>
        </>
      }>
      <form id="person-form" className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>Full name</span>
          <input className="input" {...field("name")} required maxLength={120} data-autofocus placeholder="Jordan Lee" />
        </label>
        <label className="field">
          <span>Work email</span>
          <input className="input" type="email" {...field("email")} required maxLength={254} autoComplete="off" placeholder="jordan@company.com" />
        </label>
        <label className="field">
          <span>Temporary password</span>
          <input className="input" type="password" {...field("password")} required minLength={8} maxLength={72} autoComplete="new-password" />
          <span className="hint">At least 8 characters. Ask them to change it after signing in.</span>
        </label>
        <label className="field">
          <span>Role</span>
          <select className="select" {...field("role")}>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label} — {r.help}</option>)}
          </select>
        </label>
        <ErrorNote error={error} />
      </form>
    </Modal>
  );
}

export default function Team() {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const isAdmin = can(user, "admin");
  const { data, setData, error } = useResource("/users", { enabled: isAdmin });
  const [adding, setAdding] = useState(false);

  if (!isAdmin) return <Navigate to="/overview" replace />;
  const users = data?.users ?? [];
  const setUsers = (fn) => setData((d) => ({ ...d, users: fn(d.users) }));

  async function changeRole(person, role) {
    try {
      const { user: changed } = await api(`/users/${person.id}`, { method: "PATCH", body: { role } });
      setUsers((list) => list.map((x) => (x.id === changed.id ? changed : x)));
      toast.success(`${changed.name} is now ${role === "admin" ? "an" : "a"} ${role}`);
    } catch (e) {
      toast.error(e);
    }
  }

  async function remove(person) {
    const ok = await confirm({
      title: `Remove ${person.name}?`,
      message: "They will be signed out and lose access to this workspace. Their tasks become unassigned.",
      confirmLabel: "Remove person", danger: true
    });
    if (!ok) return;
    try {
      await api(`/users/${person.id}`, { method: "DELETE" });
      setUsers((list) => list.filter((x) => x.id !== person.id));
      toast.success(`Removed ${person.name}`);
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <div className="page">
      <PageHeader title="Team" count={data ? users.length : null}
        description="Manage who can access this workspace and what they can do."
        actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="user-plus" size={16} />Add person</button>} />

      {data && (
        <div className="role-summary">
          {ROLES.map((r) => {
            const n = users.filter((u) => u.role === r.value).length;
            return <span key={r.value} className={`badge role-${r.value}`} title={r.help}>{plural(n, r.label.toLowerCase())}</span>;
          })}
        </div>
      )}

      <ErrorNote error={error} />

      <div className="card table-card">
        <table className="table">
          <thead>
            <tr><th>Person</th><th className="hide-sm">Email</th><th>Role</th><th><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {!data && Array.from({ length: 3 }, (_, i) => (
              <tr key={i}><td colSpan={4}><span className="skeleton" style={{ display: "block", height: 28 }} /></td></tr>
            ))}
            {users.map((p) => {
              const self = p.id === user.id;
              return (
                <tr key={p.id}>
                  <td>
                    <div className="person">
                      <Avatar person={p} />
                      <div><strong>{p.name}{self && <span className="subtle"> (you)</span>}</strong></div>
                    </div>
                  </td>
                  <td className="hide-sm muted">{p.email}</td>
                  <td>
                    {self ? <RoleBadge role={p.role} /> : (
                      <select className="select select-sm" value={p.role} aria-label={`Role of ${p.name}`}
                        onChange={(e) => changeRole(p, e.target.value)}>
                        {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                      </select>
                    )}
                  </td>
                  <td>
                    {!self && (
                      <button className="icon-btn danger" onClick={() => remove(p)} aria-label={`Remove ${p.name}`}>
                        <Icon name="trash" size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {adding && (
        <AddPersonModal onClose={() => setAdding(false)} onAdded={(added) => {
          setUsers((list) => [...list, added]);
          setAdding(false);
          toast.success(`Added ${added.name}`);
        }} />
      )}
    </div>
  );
}
