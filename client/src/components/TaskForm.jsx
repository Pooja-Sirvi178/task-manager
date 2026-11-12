// client/src/components/TaskForm.jsx
import { useState } from 'react';
import * as taskService from '../services/taskService';
import { getErrorMessage } from '../utils/errors';

const EMPTY = { title: '', assignee: '', priority: 'medium', dueDate: '' };

export default function TaskForm({ project, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Only the owner and members can be assigned (the server checks this too)
  const people = [project.owner, ...project.members];

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    // Send optional fields only when filled in: the API rejects empty strings
    const payload = { title: form.title, project: project._id, priority: form.priority };
    if (form.assignee) payload.assignee = form.assignee;
    if (form.dueDate) payload.dueDate = form.dueDate;

    try {
      await taskService.create(payload);
      setForm(EMPTY);
      onCreated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card row" onSubmit={onSubmit}>
      <input name="title" placeholder="New task title" value={form.title} onChange={onChange} required />
      <select name="assignee" value={form.assignee} onChange={onChange}>
        <option value="">Unassigned</option>
        {people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
      </select>
      <select name="priority" value={form.priority} onChange={onChange}>
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
      </select>
      <input type="date" name="dueDate" value={form.dueDate} onChange={onChange} />
      <button disabled={busy}>Add task</button>
      {error && <p className="error full">{error}</p>}
    </form>
  );
}