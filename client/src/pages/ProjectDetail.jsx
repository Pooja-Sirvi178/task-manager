// client/src/pages/ProjectDetail.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import MemberManager from '../components/MemberManager';
import Modal from '../components/Modal';
import ProjectForm from '../components/ProjectForm';
import { Skeleton } from '../components/Skeleton';
import TaskForm from '../components/TaskForm';
import * as projectService from '../services/projectService';
import * as taskService from '../services/taskService';
import { getErrorMessage } from '../utils/errors';
import { formatDate, isOverdue } from '../utils/format';

const STATUS_LABEL = { todo: 'To do', in_progress: 'In progress', done: 'Done' };
const FILTERS = [['all', 'All'], ...Object.entries(STATUS_LABEL)];

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(null); // { type: 'task' | 'editProject' | 'deleteProject' | 'deleteTask', task? }
  const [busy, setBusy] = useState(false);

  // Loads quietly: the page is never replaced by a spinner after the first load
  const load = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([
        projectService.get(id),
        taskService.list({ project: id, limit: 100 }),
      ]);
      setProject(p.project);
      setTasks(t.items);
      setTotalTasks(t.pagination.total);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Counts come from the loaded tasks, so they react instantly to every change.
  // (Managers load all tasks of the project, members load only their own: same rule as the server.)
  const stats = useMemo(() => {
    const counts = { todo: 0, in_progress: 0, done: 0 };
    tasks.forEach((t) => { counts[t.status] += 1; });
    return counts;
  }, [tasks]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return tasks.filter(
      (t) => (filter === 'all' || t.status === filter) && (!term || t.title.toLowerCase().includes(term))
    );
  }, [tasks, filter, query]);

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: '1rem' }}>
        <Skeleton height={32} width="40%" />
        <Skeleton height={90} />
        <Skeleton height={260} />
      </div>
    );
  }
  if (!project) {
    return (
      <EmptyState
        icon="🚫"
        title="Project not available"
        text={error || 'It may have been deleted, or you may not have access to it.'}
        action={<Link to="/" className="btn btn-primary">Back to projects</Link>}
      />
    );
  }

  // Who may do what (the server enforces the same rules)
  const canManage = user.role === 'admin' || project.owner._id === user._id;
  const canChangeStatus = (task) => canManage || task.assignee?._id === user._id;
  const total = tasks.length;
  const percent = total ? Math.round((stats.done / total) * 100) : 0;

  const closeModal = () => setModal(null);
  const onSaved = () => { closeModal(); load(); };

  // Optimistic: the screen changes at once; if the server says no, we undo it
  const onStatus = async (task, status) => {
    const before = tasks;
    setTasks((list) => list.map((t) => (t._id === task._id ? { ...t, status } : t)));
    try {
      await taskService.update(task._id, { status });
    } catch (err) {
      setTasks(before);
      toast.error(getErrorMessage(err));
    }
  };

  const confirmDeleteTask = async () => {
    setBusy(true);
    try {
      await taskService.remove(modal.task._id);
      toast.success('Task deleted');
      closeModal();
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteProject = async () => {
    setBusy(true);
    try {
      await projectService.remove(project._id);
      toast.success('Project deleted');
      navigate('/');
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <>
      <Link to="/" className="back-link">← All projects</Link>
      <div className="page-head">
        <div>
          <h1>{project.name}</h1>
          <p className="muted">{project.description || 'No description'}</p>
        </div>
        {canManage && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-ghost" onClick={() => setModal({ type: 'editProject' })}>Edit</button>
            <button className="btn btn-danger" onClick={() => setModal({ type: 'deleteProject' })}>Delete</button>
          </div>
        )}
      </div>

      <div className="stats">
        <div className="card stat"><strong>{total}</strong><span className="muted">{canManage ? 'Total tasks' : 'My tasks'}</span></div>
        <div className="card stat"><strong>{stats.todo}</strong><span className="muted">To do</span></div>
        <div className="card stat"><strong>{stats.in_progress}</strong><span className="muted">In progress</span></div>
        <div className="card stat">
          <strong>{stats.done}</strong><span className="muted">Done · {percent}%</span>
          <div className="progress" aria-hidden="true"><div style={{ width: `${percent}%` }} /></div>
        </div>
      </div>

      <div className="detail-grid">
        <section className="card">
          <div className="page-head" style={{ marginBottom: '0.8rem' }}>
            <h3 style={{ margin: 0 }}>{canManage ? 'Tasks' : 'My tasks'}</h3>
            {canManage && (
              <button className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'task' })}>+ Add task</button>
            )}
          </div>

          <div className="toolbar" style={{ marginBottom: '0.8rem' }}>
            <div className="chips" role="group" aria-label="Filter by status">
              {FILTERS.map(([key, label]) => (
                <button key={key} className={`chip ${filter === key ? 'on' : ''}`} onClick={() => setFilter(key)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="search">
              <input className="input" type="search" placeholder="Filter by title..." aria-label="Filter tasks by title" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>

          {tasks.length === 0 ? (
            <EmptyState
              icon="✅"
              title="No tasks yet"
              text={canManage ? 'Add the first task for this project.' : 'Nothing is assigned to you in this project.'}
            />
          ) : visible.length === 0 ? (
            <p className="muted center">No tasks match this filter.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Task</th><th>Assignee</th><th>Priority</th><th>Due</th><th>Status</th><th /></tr>
                </thead>
                <tbody>
                  {visible.map((t) => (
                    <tr key={t._id}>
                      <td>
                        <div className="task-title">{t.title}</div>
                        {t.description && <div className="muted small">{t.description.slice(0, 60)}{t.description.length > 60 ? '…' : ''}</div>}
                      </td>
                      <td>
                        {t.assignee
                          ? <span className="person"><Avatar name={t.assignee.name} size={26} /> {t.assignee.name}</span>
                          : <span className="muted">Unassigned</span>}
                      </td>
                      <td><span className={`badge ${t.priority}`}>{t.priority}</span></td>
                      <td className={isOverdue(t) ? 'overdue' : ''}>
                        {t.dueDate ? formatDate(t.dueDate) : '–'}{isOverdue(t) && ' (overdue)'}
                      </td>
                      <td>
                        <select
                          className="status-select"
                          data-status={t.status}
                          value={t.status}
                          disabled={!canChangeStatus(t)}
                          aria-label={`Status of ${t.title}`}
                          onChange={(e) => onStatus(t, e.target.value)}
                        >
                          {Object.entries(STATUS_LABEL).map(([key, label]) => (
                            <option key={key} value={key}>{label}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {canManage && (
                          <div className="actions">
                            <button className="icon-btn" aria-label={`Edit ${t.title}`} title="Edit" onClick={() => setModal({ type: 'task', task: t })}>✏️</button>
                            <button className="icon-btn" aria-label={`Delete ${t.title}`} title="Delete" onClick={() => setModal({ type: 'deleteTask', task: t })}>🗑️</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {totalTasks > tasks.length && (
            <p className="muted small" style={{ marginTop: '0.6rem' }}>Showing the first {tasks.length} of {totalTasks} tasks.</p>
          )}
        </section>

        <aside>
          {canManage ? (
            <MemberManager project={project} onChanged={load} />
          ) : (
            <div className="card">
              <h3>Team</h3>
              <ul className="plain">
                <li><span className="person"><Avatar name={project.owner.name} size={28} /> {project.owner.name}</span><span className="badge manager">owner</span></li>
                {project.members.map((m) => (
                  <li key={m._id}><span className="person"><Avatar name={m.name} size={28} /> {m.name}</span></li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {modal?.type === 'task' && (
        <Modal title={modal.task ? 'Edit task' : 'New task'} onClose={closeModal}>
          <TaskForm project={project} task={modal.task} onSaved={onSaved} onCancel={closeModal} />
        </Modal>
      )}
      {modal?.type === 'editProject' && (
        <Modal title="Edit project" onClose={closeModal}>
          <ProjectForm project={project} onSaved={onSaved} onCancel={closeModal} />
        </Modal>
      )}
      {modal?.type === 'deleteTask' && (
        <ConfirmDialog
          title="Delete task"
          message={`Delete "${modal.task.title}"? This cannot be undone from the app.`}
          busy={busy}
          onConfirm={confirmDeleteTask}
          onCancel={closeModal}
        />
      )}
      {modal?.type === 'deleteProject' && (
        <ConfirmDialog
          title="Delete project"
          message={`Delete "${project.name}" and all of its tasks?`}
          busy={busy}
          onConfirm={confirmDeleteProject}
          onCancel={closeModal}
        />
      )}
    </>
  );
}