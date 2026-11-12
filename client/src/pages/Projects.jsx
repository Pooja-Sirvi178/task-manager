// client/src/pages/Projects.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Pagination from '../components/Pagination';
import * as projectService from '../services/projectService';
import { getErrorMessage } from '../utils/errors';

export default function Projects() {
  const { user } = useAuth();
  const canCreate = user.role !== 'member'; // convenience only: the server decides

  const [data, setData] = useState({ items: [], pagination: { page: 1, pages: 1, total: 0 } });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState(''); // the search that is actually applied
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true; // ignore results of outdated requests
    setLoading(true);
    projectService
      .list({ page, limit: 6, ...(query && { search: query }) })
      .then((d) => { if (active) { setData(d); setError(''); } })
      .catch((e) => active && setError(getErrorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [page, query, reloadKey]);

  const onSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setQuery(search.trim());
  };

  const onCreate = async (e) => {
    e.preventDefault();
    try {
      await projectService.create({ name });
      setName('');
      setPage(1);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <>
      <h2>Projects</h2>

      {canCreate && (
        <form className="card row" onSubmit={onCreate}>
          <input placeholder="New project name" value={name} onChange={(e) => setName(e.target.value)} required />
          <button>Create project</button>
        </form>
      )}

      <form className="row" onSubmit={onSearch}>
        <input placeholder="Search projects" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button>Search</button>
      </form>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Loading...</p>}
      {!loading && data.items.length === 0 && <p className="muted">No projects to show.</p>}

      <div className="grid">
        {data.items.map((p) => (
          <Link key={p._id} to={`/projects/${p._id}`} className="card link">
            <h3>{p.name}</h3>
            <p className="muted">Owner: {p.owner?.name} · {p.members.length} member(s)</p>
          </Link>
        ))}
      </div>

      <Pagination pagination={data.pagination} onPage={setPage} />
    </>
  );
}