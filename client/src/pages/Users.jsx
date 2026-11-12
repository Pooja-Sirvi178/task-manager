// client/src/pages/Users.jsx
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Pagination from '../components/Pagination';
import * as userService from '../services/userService';
import { getErrorMessage } from '../utils/errors';

export default function Users() {
  const { user: me } = useAuth();
  const [data, setData] = useState({ items: [], pagination: { page: 1, pages: 1, total: 0 } });
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    userService
      .list({ page, limit: 10 })
      .then((d) => active && setData(d))
      .catch((e) => active && setError(getErrorMessage(e)));
    return () => { active = false; };
  }, [page, reloadKey]);

  const onRole = async (id, role) => {
    try {
      setError('');
      await userService.changeRole(id, role);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <>
      <h2>Users</h2>
      {error && <p className="error">{error}</p>}
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
        <tbody>
          {data.items.map((u) => (
            <tr key={u._id}>
              <td>{u.name}</td>
              <td>{u.email}</td>
              <td>
                <select value={u.role} disabled={u._id === me._id} onChange={(e) => onRole(u._id, e.target.value)}>
                  <option value="admin">admin</option>
                  <option value="manager">manager</option>
                  <option value="member">member</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination pagination={data.pagination} onPage={setPage} />
    </>
  );
}