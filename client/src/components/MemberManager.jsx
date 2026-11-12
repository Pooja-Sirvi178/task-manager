import { useEffect, useState } from 'react';
import * as projectService from '../services/projectService';
import * as userService from '../services/userService';
import { useToast } from '../context/ToastContext';
import useDebounce from '../hooks/useDebounce';
import { getErrorMessage } from '../utils/errors';
import Avatar from './Avatar';
import ConfirmDialog from './ConfirmDialog';

export default function MemberManager({ project, onChanged }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search, 300);

  const taken = new Set([project.owner._id, ...project.members.map((m) => m._id)]);

  // Search as you type (waits until you pause)
  useEffect(() => {
    const term = debounced.trim();
    if (!term) { setResults([]); return undefined; }
    let active = true;
    userService
      .directory(term)
      .then((users) => active && setResults(users))
      .catch((err) => active && toast.error(getErrorMessage(err)));
    return () => { active = false; };
  }, [debounced, toast]);

  const add = async (person) => {
    try {
      await projectService.addMember(project._id, person._id);
      toast.success(`${person.name} added to the project`);
      setSearch('');
      setResults([]);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const confirmRemove = async () => {
    setBusy(true);
    try {
      await projectService.removeMember(project._id, removing._id);
      toast.success(`${removing.name} removed`);
      setRemoving(null);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const candidates = results.filter((u) => !taken.has(u._id));

  return (
    <div className="card">
      <h3>Members</h3>
      <ul className="plain">
        <li>
          <span className="person"><Avatar name={project.owner.name} size={28} /> {project.owner.name}</span>
          <span className="badge manager">owner</span>
        </li>
        {project.members.map((m) => (
          <li key={m._id}>
            <span className="person"><Avatar name={m.name} size={28} /> {m.name}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setRemoving(m)}>Remove</button>
          </li>
        ))}
      </ul>

      <div className="divider" />
      <label className="small muted" htmlFor="member-search">Add a person</label>
      <input
        id="member-search"
        className="input"
        placeholder="Search by name or email"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        autoComplete="off"
      />
      {search.trim() && candidates.length === 0 && debounced === search && (
        <p className="muted small" style={{ marginTop: '0.5rem' }}>No matching users to add.</p>
      )}
      <ul className="plain" style={{ marginTop: '0.6rem' }}>
        {candidates.map((u) => (
          <li key={u._id}>
            <span className="person">
              <Avatar name={u.name} size={28} />
              <span>{u.name}<br /><span className="muted small">{u.email}</span></span>
            </span>
            <button className="btn btn-primary btn-sm" onClick={() => add(u)}>Add</button>
          </li>
        ))}
      </ul>

      {removing && (
        <ConfirmDialog
          title="Remove member"
          message={`Remove ${removing.name} from this project? Their tasks in this project will become unassigned.`}
          confirmLabel="Remove"
          busy={busy}
          onConfirm={confirmRemove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  );
}