// client/src/pages/AuthPage.jsx
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/errors';

// One component for both screens: mode is "login" or "register"
export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />; // already logged in

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) await login({ email: form.email, password: form.password });
      else await register(form);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="card auth" onSubmit={onSubmit}>
      <h2>{isLogin ? 'Login' : 'Create account'}</h2>
      {!isLogin && <input name="name" placeholder="Name" value={form.name} onChange={onChange} required />}
      <input name="email" type="email" placeholder="Email" value={form.email} onChange={onChange} required />
      <input name="password" type="password" placeholder="Password" value={form.password} onChange={onChange} required />
      {!isLogin && <p className="muted">At least 8 characters, with a letter and a number.</p>}
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait...' : isLogin ? 'Login' : 'Register'}</button>
      <p className="muted">
        {isLogin ? <>No account? <Link to="/register">Register</Link></> : <>Have an account? <Link to="/login">Login</Link></>}
      </p>
    </form>
  );
}