// client/src/pages/AuthPage.jsx
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/errors';
import { PASSWORD_RULES as RULES } from '../utils/passwordRules';

// One component for both screens: mode is "login" or "register"
export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />; // already logged in

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const passwordOk = RULES.every((rule) => rule.test(form.password));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) await login({ email: form.email, password: form.password });
      else await register({ ...form, name: form.name.trim() });
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <h1>Plan work.<br />Ship together.</h1>
        <p>Organise projects, assign tasks and keep every team member on the same page.</p>
        <ul>
          <li>Projects with clear owners and members</li>
          <li>Tasks with priorities and due dates</li>
          <li>Role-based access for admins, managers and members</li>
        </ul>
      </section>

      <section className="auth-panel">
        <form className="auth-card" onSubmit={onSubmit} noValidate={false}>
          <h2>{isLogin ? 'Welcome back' : 'Create your account'}</h2>
          <p className="muted">{isLogin ? 'Log in to continue.' : 'It only takes a minute.'}</p>

          {error && <div className="alert alert-error" role="alert">{error}</div>}

          {!isLogin && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" className="input" name="name" value={form.name} onChange={onChange} autoComplete="name" maxLength={50} required />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" className="input" type="email" name="email" value={form.email} onChange={onChange} autoComplete="email" required />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="input-wrap">
              <input
                id="password"
                className="input"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={onChange}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {!isLogin && (
            <ul className="rules">
              {RULES.map((rule) => (
                <li key={rule.label} className={rule.test(form.password) ? 'ok' : ''}>
                  {rule.test(form.password) ? '✓' : '○'} {rule.label}
                </li>
              ))}
            </ul>
          )}

          <button className="btn btn-primary btn-block" disabled={busy || (!isLogin && !passwordOk)}>
            {busy ? 'Please wait...' : isLogin ? 'Log in' : 'Create account'}
          </button>

          <p className="muted small" style={{ marginTop: '1rem', textAlign: 'center' }}>
            {isLogin
              ? <>New here? <Link to="/register">Create an account</Link></>
              : <>Already registered? <Link to="/login">Log in</Link></>}
          </p>
        </form>
      </section>
    </div>
  );
}