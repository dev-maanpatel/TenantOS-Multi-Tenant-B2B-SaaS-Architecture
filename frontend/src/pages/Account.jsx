import { useState } from "react";
import { useAuth } from "../auth.jsx";

export default function Account() {
  const { user, changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setSaved(false);
    if (next !== confirm) {
      setError("The new passwords do not match");
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Account</h1>
      <p className="muted">{user.name} · {user.email}</p>
      <form className="narrow" onSubmit={onSubmit}>
        <label htmlFor="current">Current password</label>
        <input id="current" type="password" value={current} required autoComplete="current-password"
          onChange={(e) => setCurrent(e.target.value)} />
        <label htmlFor="next">New password</label>
        <input id="next" type="password" value={next} required minLength={8} maxLength={72}
          autoComplete="new-password" onChange={(e) => setNext(e.target.value)} />
        <label htmlFor="confirm">Confirm new password</label>
        <input id="confirm" type="password" value={confirm} required autoComplete="new-password"
          onChange={(e) => setConfirm(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p className="success" role="status">Password changed. Your other sessions are signed out.</p>}
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
      </form>
    </>
  );
}
