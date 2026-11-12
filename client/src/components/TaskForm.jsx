import { useState } from 'react';
import * as taskService from '../services/taskService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/errors';
import { toDateInput } from '../utils/format';

export default function TaskForm({ project, task, onSaved, onCancel }) {
  const editing = Boolean(task);
  const toast = useToast();
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    assignee: task?.assignee?._id || '',
    priority: task?.priority || 'medium',
    status: task?.status || 'todo',
    dueDate: toDateInput(task?.dueDate),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Only the owner and members can be assigned (the server checks this too)
  const people = [project.owner, ...project.members];

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      priority: form.priority,
      status: form.status,
    };

    try {
      if (editing) {
        payload.assignee = form.assignee || null; // null = unassign
        payload.dueDate = form.dueDate || null;   // null = no due date
        await taskService.update(task._id, payload);
      } else {
        payload.project = project._id;
        if (form.assignee) payload.assignee = form.assignee;
        if (form.dueDate) payload.dueDate = form.dueDate;
        await taskService.create(payload);
      }
      toast.success(editing ? 'Task updated' : 'Task created');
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
        <label htmlFor="t-title">Title</label>
        <input id="t-title" className="input" name="title" value={form.title} onChange={onChange} maxLength={150} required autoFocus />
      </div>
      <div className="field">
        <label htmlFor="t-desc">Description <span className="muted">(optional)</span></label>
        <textarea id="t-desc" className="textarea" name="description" value={form.description} onChange={onChange} maxLength={2000} />
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="t-assignee">Assignee</label>
          <select id="t-assignee" className="select" name="assignee" value={form.assignee} onChange={onChange}>
            <option value="">Unassigned</option>
            {people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="t-due">Due date</label>
          <input id="t-due" className="input" type="date" name="dueDate" value={form.dueDate} onChange={onChange} />
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="t-priority">Priority</label>
          <select id="t-priority" className="select" name="priority" value={form.priority} onChange={onChange}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="t-status">Status</label>
          <select id="t-status" className="select" name="status" value={form.status} onChange={onChange}>
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </select>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Add task'}</button>
      </div>
    </form>
  );
}