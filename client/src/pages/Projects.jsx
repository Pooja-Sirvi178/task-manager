// client/src/pages/Projects.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import ProjectForm from '../components/ProjectForm';
import { SkeletonCards } from '../components/Skeleton';
import useDebounce from '../hooks/useDebounce';
import * as projectService from '../services/projectService';
import { getErrorMessage } from '../utils/errors';
import { formatDate } from '../utils/format';

export default function Projects() {
  const { user } = useAuth();
  const toast = useToast();
  const canCreate = user.role !== 'member'; // convenience only: the server decides

  const [data, setData] = useState({ items: [], pagination: { page: 1, pages: 1, total: 0 } });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [loaded, setLoaded] = useState(false);   // false only until the first answer arrives
  const [reloadKey, setReloadKey] = useState(0);
  const query = useDebounce(search.trim(), 350);

  useEffect(() => {
    let active = true; // ignore results of outdated requests
    projectService
      .list({ page, limit: 6, ...(query && { search: query }) })
      .then((d) => active && setData(d))
      .catch((err) => active && toast.error(getErrorMessage(err)))
      .finally(() => active && setLoaded(true));
    return () => { active = false; };
  }, [page, query, reloadKey, toast]);

  const onSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const onCreated = () => {
    setCreating(false);
    setPage(1);
    setReloadKey((k) => k + 1);
  };

  const newButton = canCreate && (
    <button className="btn btn-primary" onClick={() => setCreating(true)}>+ New project</button>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="muted">{loaded ? `${data.pagination.total} project(s)` : 'Loading...'}</p>
        </div>
        {newButton}
      </div>

      <div className="toolbar">
        <div className="search">
          <input
            className="input"
            type="search"
            placeholder="Search projects..."
            aria-label="Search projects"
            value={search}
            onChange={onSearch}
          />
        </div>
      </div>

      {!loaded && <SkeletonCards />}

      {loaded && data.items.length === 0 && (
        query ? (
          <EmptyState icon="🔍" title="No matches" text={`No project matches "${query}".`} />
        ) : (
          <EmptyState
            icon="🗂️"
            title="No projects yet"
            text={canCreate ? 'Create your first project to get started.' : 'You will see a project here once a manager adds you to it.'}
            action={newButton}
          />
        )
      )}

      {loaded && data.items.length > 0 && (
        <div className="grid">
          {data.items.map((p) => (
            <Link key={p._id} to={`/projects/${p._id}`} className="card project-card">
              <h3>{p.name}</h3>
              <p className="desc">{p.description || 'No description'}</p>
              <div className="foot">
                <div className="avatar-stack">
                  {[p.owner, ...p.members].slice(0, 4).map((person) => (
                    <Avatar key={person._id} name={person.name} size={28} />
                  ))}
                </div>
                <span className="muted small">{formatDate(p.createdAt)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Pagination pagination={data.pagination} onPage={setPage} />

      {creating && (
        <Modal title="New project" onClose={() => setCreating(false)}>
          <ProjectForm onSaved={onCreated} onCancel={() => setCreating(false)} />
        </Modal>
      )}
    </>
  );
}