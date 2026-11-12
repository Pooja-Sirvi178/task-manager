// client/src/pages/Users.jsx
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { Skeleton } from '../components/Skeleton';
import UserForm from '../components/UserForm';
import useDebounce from '../hooks/useDebounce';
import * as userService from '../services/userService';
import { getErrorMessage } from '../utils/errors';

const STATUS_FILTERS = [['all', 'All'], ['active', 'Active'], ['inactive', 'Inactive']];

export default function Users() {
  const { user: me } = useAuth();
  const toast = useToast();

  const [data, setData] = useState({ items: [], pagination: { page: 1, pages: 1, total: 0 } });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('all');
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [modal, setModal] = useState(null); // { type: 'form' | 'deactivate' | 'delete', user? }
  const [busy, setBusy] = useState(false);
  const query = useDebounce(search.trim(), 350);

  useEffect(() => {
    let active = true;
    userService
      .list({
        page,
        limit: 10,
        ...(query && { search: query }),
        ...(role && { role }),
        ...(status !== 'all' && { status }),
      })
      .then((d) => active && setData(d))
      .catch((err) => active && toast.error(getErrorMessage(err)))
      .finally(() => active && setLoaded(true));
    return () => { active = false; };
  }, [page, query, role, status, reloadKey, toast]);

  const reload = () => setReloadKey((k) => k + 1);
  const closeModal = () => setModal(null);
  const filtered = Boolean(query || role || status !== 'all');

  const onRole = async (person, newRole) => {
    try {
      await userService.changeRole(person._id, newRole);
      toast.success(`${person.name} is now a ${newRole}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      reload(); // always show what the server really has
    }
  };

  // Runs a server action, then shows a toast and refreshes the list
  const perform = async (action, successMessage) => {
    setBusy(true);
    try {
      const result = await action();
      toast.success(typeof successMessage === 'function' ? successMessage(result) : successMessage);
      closeModal();
      reload();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const activate = (person) => perform(() => userService.setActive(person._id, true), `${person.name} reactivated`);
  const deactivate = (person) => perform(() => userService.setActive(person._id, false), `${person.name} deactivated`);

  const remove = async (person) => {
    const ok = await perform(
      () => userService.remove(person._id),
      (result) =>
        result.projectsTransferred
          ? `${person.name} deleted. ${result.projectsTransferred} project(s) transferred to you.`
          : `${person.name} deleted`
    );
    // Deleted the last person on this page? Step back one page.
    if (ok && data.items.length === 1 && page > 1) setPage((p) => p - 1);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Employees</h1>
          <p className="muted">{loaded ? `${data.pagination.total} employee(s)` : 'Loading...'}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ type: 'form' })}>+ Add employee</button>
      </div>

      <div className="toolbar">
        <div className="search">
          <input
            className="input"
            type="search"
            placeholder="Search by name or email..."
            aria-label="Search employees"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select
          className="select"
          style={{ width: 'auto' }}
          aria-label="Filter by role"
          value={role}
          onChange={(e) => { setRole(e.target.value); setPage(1); }}
        >
          <option value="">All roles</option>
          <option value="admin">Admins</option>
          <option value="manager">Managers</option>
          <option value="member">Members</option>
        </select>
        <div className="chips" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map(([key, label]) => (
            <button key={key} className={`chip ${status === key ? 'on' : ''}`} onClick={() => { setStatus(key); setPage(1); }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {!loaded ? (
        <div className="card" style={{ display: 'grid', gap: '0.8rem' }}>
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} height={34} />)}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={filtered ? '🔍' : '👥'}
          title={filtered ? 'No employees match' : 'No employees yet'}
          text={filtered ? 'Try a different search or filter.' : 'Add the first employee to get started.'}
        />
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr><th>Employee</th><th>Role</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {data.items.map((u) => {
                const isMe = u._id === me._id;
                return (
                  <tr key={u._id} className={u.isActive ? '' : 'row-inactive'}>
                    <td>
                      <span className="person">
                        <Avatar name={u.name} size={34} />
                        <span>
                          <span className="task-title">{u.name}</span>{isMe && <span className="muted small"> (you)</span>}
                          <br /><span className="muted small">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 'auto' }}
                        value={u.role}
                        disabled={isMe}
                        aria-label={`Role of ${u.name}`}
                        title={isMe ? 'You cannot change your own role' : ''}
                        onChange={(e) => onRole(u, e.target.value)}
                      >
                        <option value="admin">admin</option>
                        <option value="manager">manager</option>
                        <option value="member">member</option>
                      </select>
                    </td>
                    <td><span className={`badge ${u.isActive ? 'active' : 'inactive'}`}>{u.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div className="actions">
                        <button className="icon-btn" aria-label={`Edit ${u.name}`} title="Edit" onClick={() => setModal({ type: 'form', user: u })}>✏️</button>
                        {!isMe && (
                          u.isActive ? (
                            <button className="btn btn-ghost btn-sm" onClick={() => setModal({ type: 'deactivate', user: u })}>Deactivate</button>
                          ) : (
                            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => activate(u)}>Reactivate</button>
                          )
                        )}
                        <button
                          className="icon-btn"
                          aria-label={`Delete ${u.name}`}
                          title={isMe ? 'You cannot delete your own account' : 'Delete'}
                          disabled={isMe}
                          onClick={() => setModal({ type: 'delete', user: u })}
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data.pagination} onPage={setPage} />

      {modal?.type === 'form' && (
        <Modal title={modal.user ? 'Edit employee' : 'Add employee'} onClose={closeModal}>
          <UserForm user={modal.user} onSaved={() => { closeModal(); reload(); }} onCancel={closeModal} />
        </Modal>
      )}
      {modal?.type === 'deactivate' && (
        <ConfirmDialog
          title="Deactivate employee"
          message={`${modal.user.name} will be signed out and cannot log in until you reactivate the account. Their projects and tasks stay as they are.`}
          confirmLabel="Deactivate"
          busy={busy}
          onConfirm={() => deactivate(modal.user)}
          onCancel={closeModal}
        />
      )}
      {modal?.type === 'delete' && (
        <ConfirmDialog
          title="Delete employee"
          message={`Delete ${modal.user.name}? They lose access at once, are removed from all projects and their tasks become unassigned. Projects they own will be transferred to you. This cannot be undone from the app.`}
          confirmLabel="Delete employee"
          busy={busy}
          onConfirm={() => remove(modal.user)}
          onCancel={closeModal}
        />
      )}
    </>
  );
}