// client/src/components/MemberManager.jsx
import { useState } from 'react';
import * as projectService from '../services/projectService';
import * as userService from '../services/userService';
import { getErrorMessage } from '../utils/errors';

export default function MemberManager({ project, onChanged }) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  const taken = new Set([project.owner._id, ...project.members.map((m) => m._id)]);

  const run = async (action) => {
    try {
      setError('');
      await action();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const onSearch = (e) => {
    e.preventDefault();
    run(async () => setResults(await userService.directory(search.trim())));
  };

  const add = (userId) =>
    run(async () => {
      await projectService.addMember(project._id, userId);
      setResults([]);
      setSearch('');
      onChanged();
    });

  const remove = (userId) =>
    run(async () => {
      await projectService.removeMember(project._id, userId);
      onChanged();
    });

  return (
    <div className="card">
      <h3>Members</h3>
      <ul className="plain">
        <li>{project.owner.name} <span className="badge">owner</span></li>
        {project.members.map((m) => (
          <li key={m._id}>
            {m.name} <span className="muted">{m.email}</span>
            <button className="small danger" onClick={() => remove(m._id)}>Remove</button>
          </li>
        ))}
      </ul>

      <form className="row" onSubmit={onSearch}>
        <input placeholder="Find user by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button>Search</button>
      </form>

      <ul className="plain">
        {results.filter((u) => !taken.has(u._id)).map((u) => (
          <li key={u._id}>
            {u.name} <span className="muted">{u.email}</span>
            <button className="small" onClick={() => add(u._id)}>Add</button>
          </li>
        ))}
      </ul>
      {error && <p className="error">{error}</p>}
    </div>
  );
}