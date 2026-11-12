// client/src/pages/ProjectDetail.jsx
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import MemberManager from '../components/MemberManager';
import TaskForm from '../components/TaskForm';
import * as projectService from '../services/projectService';
import * as taskService from '../services/taskService';
import { getErrorMessage } from '../utils/errors';

const STATUS_LABEL = { todo: 'To do', in_progress: 'In progress', done: 'Done' };

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [stats, setStats] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([
        projectService.get(id),
        taskService.list({ project: id, limit: 100 }),
      ]);
      setProject(p.project);
      setStats(p.taskStats);
      setTasks(t.items);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <p className="muted">Loading...</p>;
  if (!project) return <p className="error">{error || 'Project not found'}</p>;

  // Who may do what (the server enforces the same rules)
  const canManage = user.role === 'admin' || project.owner._id === user._id;
  const canChangeStatus = (task) => canManage || task.assignee?._id === user._id;

  const run = async (action) => {
    try {
      setError('');
      await action();
      await load(); // reload so the numbers are always correct
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const onStatus = (task, status) => run(() => taskService.update(task._id, { status }));
  const onDeleteTask = (task) => run(() => taskService.remove(task._id));

  const onDeleteProject = async () => {
    if (!window.confirm(`Delete "${project.name}" and all its tasks?`)) return;
    try {
      await projectService.remove(project._id);
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <>
      <div className="row between">
        <h2>{project.name}</h2>
        {canManage && <button className="danger" onClick={onDeleteProject}>Delete project</button>}
      </div>
      {project.description && <p>{project.description}</p>}
      {error && <p className="error">{error}</p>}

      <div className="stats">
        {Object.entries(STATUS_LABEL).map(([key, label]) => (
          <div key={key} className="card stat">
            <strong>{stats[key]}</strong>
            <span className="muted">{label}</span>
          </div>
        ))}
      </div>

      {canManage ? (
        <MemberManager project={project} onChanged={load} />
      ) : (
        <p className="muted">
          Owner: {project.owner.name} · Members: {project.members.map((m) => m.name).join(', ') || 'none'}
        </p>
      )}

      {canManage && <TaskForm project={project} onCreated={load} />}

      <h3>{canManage ? 'Tasks' : 'My tasks'}</h3>
      {tasks.length === 0 ? (
        <p className="muted">No tasks to show.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Title</th><th>Assignee</th><th>Priority</th><th>Due</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t._id}>
                <td>{t.title}</td>
                <td>{t.assignee?.name || '-'}</td>
                <td><span className={`badge ${t.priority}`}>{t.priority}</span></td>
                <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}</td>
                <td>
                  <select
                    value={t.status}
                    disabled={!canChangeStatus(t)}
                    onChange={(e) => onStatus(t, e.target.value)}
                  >
                    {Object.entries(STATUS_LABEL).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </td>
                <td>{canManage && <button className="small danger" onClick={() => onDeleteTask(t)}>Delete</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}