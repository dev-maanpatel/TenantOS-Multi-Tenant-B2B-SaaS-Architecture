import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { Avatar, ErrorNote, PageHeader, RoleBadge } from "../components/ui.jsx";
import { useAuth } from "../state/auth.jsx";
import { useTheme } from "../state/theme.js";
import { useToast } from "../state/toast.jsx";

function Profile() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await updateProfile({ name });
      toast.success("Profile saved");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card settings-section">
      <header><h2>Profile</h2><p>How you appear to others in your workspace.</p></header>
      <form className="form" onSubmit={onSubmit}>
        <div className="profile-head">
          <Avatar person={{ ...user, name: name || user.name }} size="lg" />
          <div>
            <strong>{user.name}</strong>
            <RoleBadge role={user.role} />
          </div>
        </div>
        <label className="field">
          <span>Full name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
        </label>
        <label className="field">
          <span>Email</span>
          <input className="input" value={user.email} disabled />
          <span className="hint">Ask an admin if your email needs to change.</span>
        </label>
        <ErrorNote error={error} />
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy || name.trim() === user.name}>{busy ? "Saving…" : "Save profile"}</button>
        </div>
      </form>
    </section>
  );
}

function Password() {
  const { changePassword } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const field = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (form.next !== form.confirm) return setError("The new passwords do not match");
    setBusy(true);
    try {
      await changePassword(form.current, form.next);
      setForm({ current: "", next: "", confirm: "" });
      toast.success("Password changed. Your other sessions were signed out.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card settings-section">
      <header><h2>Password</h2><p>Changing it signs you out everywhere else.</p></header>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>Current password</span>
          <input className="input" type="password" {...field("current")} required autoComplete="current-password" />
        </label>
        <div className="form-row">
          <label className="field">
            <span>New password</span>
            <input className="input" type="password" {...field("next")} required minLength={8} maxLength={72} autoComplete="new-password" />
          </label>
          <label className="field">
            <span>Confirm new password</span>
            <input className="input" type="password" {...field("confirm")} required autoComplete="new-password" />
          </label>
        </div>
        <ErrorNote error={error} />
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}><Icon name="lock" size={15} />{busy ? "Saving…" : "Change password"}</button>
        </div>
      </form>
    </section>
  );
}

const THEMES = [
  { value: "light", label: "Light", icon: "sun", preview: ["#f6f6f8", "#ffffff"] },
  { value: "dark", label: "Dark", icon: "moon", preview: ["#0e0e13", "#16161d"] },
  { value: "system", label: "System", icon: "monitor", preview: ["linear-gradient(90deg,#f6f6f8 50%,#0e0e13 50%)", "transparent"] }
];

function Appearance() {
  const { choice, setChoice } = useTheme();
  return (
    <section className="card settings-section">
      <header><h2>Appearance</h2><p>Saved on this device.</p></header>
      <div className="theme-options" role="group" aria-label="Theme">
        {THEMES.map((t) => (
          <button key={t.value} type="button" className="theme-option" aria-pressed={choice === t.value} onClick={() => setChoice(t.value)}>
            <span className="theme-preview" style={{ background: t.preview[0] }}>
              <i style={{ width: "28%", background: t.preview[1], borderRight: "1px solid rgba(128,128,128,.2)" }} />
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Icon name={t.icon} size={14} />{t.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function Account() {
  return (
    <div className="page">
      <PageHeader title="Account" description="Your profile, password and preferences." />
      <div className="settings">
        <Profile />
        <Password />
        <Appearance />
      </div>
    </div>
  );
}
