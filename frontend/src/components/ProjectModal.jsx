import { useState } from "react";
import { api } from "../lib/api.js";
import Modal from "./Modal.jsx";
import { ErrorNote } from "./ui.jsx";

// Creates a project, or edits `project` when given. Calls onSaved with the result.
export default function ProjectModal({ project, onClose, onSaved }) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { project: saved } = await api(project ? `/projects/${project.id}` : "/projects", {
        method: project ? "PATCH" : "POST",
        body: { name, description }
      });
      onSaved(saved);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={project ? "Edit project" : "New project"} onClose={onClose}
      description={project ? null : "Projects group related tasks on one board."}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="project-form" disabled={busy}>
            {busy ? "Saving…" : project ? "Save changes" : "Create project"}
          </button>
        </>
      }>
      <form id="project-form" className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>Name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120}
            placeholder="e.g. Website relaunch" data-autofocus />
        </label>
        <label className="field">
          <span>Description <span className="subtle">(optional)</span></span>
          <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)}
            maxLength={1000} placeholder="What is this project about?" />
        </label>
        <ErrorNote error={error} />
      </form>
    </Modal>
  );
}
