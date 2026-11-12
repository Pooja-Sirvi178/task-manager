
import { useState } from 'react';
import * as projectService from '../services/projectService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/errors';

export default function ProjectForm({ project, onSaved, onCancel }) {
  const editing = Boolean(project);
  const toast = useToast();
  const [form, setForm] = useState({ name: project?.name || '', description: project?.description || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const payload = { name: form.name.trim(), description: form.description.trim() };
    try {
      if (editing) await projectService.update(project._id, payload);
      else await projectService.create(payload);
      toast.success(editing ? 'Project updated' : 'Project created');
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="field">
        <label htmlFor="p-name">Name</label>
        <input id="p-name" className="input" name="name" value={form.name} onChange={onChange} maxLength={100} required autoFocus />
      </div>
      <div className="field">
        <label htmlFor="p-desc">Description <span className="muted">(optional)</span></label>
        <textarea id="p-desc" className="textarea" name="description" value={form.description} onChange={onChange} maxLength={1000} />
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Create project'}</button>
      </div>
    </form>
  );
}