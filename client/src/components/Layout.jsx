// client/src/components/Layout.jsx
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <header className="nav">
        <strong>Task Manager</strong>
        <nav>
          <NavLink to="/" end>Projects</NavLink>
          {user.role === 'admin' && <NavLink to="/users">Users</NavLink>}
        </nav>
        <span className="spacer" />
        <span>{user.name} <span className="badge">{user.role}</span></span>
        <button onClick={handleLogout}>Logout</button>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}