// client/src/components/UserForm.jsx
import { useState } from 'react';
import * as userService from '../services/userService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/errors';
import { PASSWORD_RULES, generatePassword } from '../utils/passwordRules';

// Used to ADD an employee (no `user` prop) and to EDIT one (name and email only)
export default function UserForm({ user, onSaved, onCancel }) {
  const editing = Boolean(user);
  const toast = useToast();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', role: 'member', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const passwordOk = PASSWORD_RULES.every((rule) => rule.test(form.password));

  const onGenerate = () => {
    setForm({ ...form, password: generatePassword() });
    setShowPassword(true); // the admin needs to see it, to pass it on
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (editing) {
        await userService.update(user._id, { name: form.name.trim(), email: form.email.trim() });
      } else {
        await userService.create({ name: form.name.trim(), email: form.email.trim(), role: form.role, password: form.password });
      }
      toast.success(editing ? 'Employee updated' : 'Employee added');
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <div className="field">
        <label htmlFor="u-name">Full name</label>
        <input id="u-name" className="input" name="name" value={form.name} onChange={onChange} maxLength={50} required autoFocus />
      </div>
      <div className="field">
        <label htmlFor="u-email">Email</label>
        <input id="u-email" className="input" type="email" name="email" value={form.email} onChange={onChange} required />
      </div>

      {!editing && (
        <>
          <div className="field">
            <label htmlFor="u-role">Role</label>
            <select id="u-role" className="select" name="role" value={form.role} onChange={onChange}>
              <option value="member">Member</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="u-password">Initial password</label>
            <div className="input-wrap">
              <input
                id="u-password"
                className="input"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={onChange}
                autoComplete="new-password"
                required
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={onGenerate}>
              Generate a strong password
            </button>
          </div>

          <ul className="rules">
            {PASSWORD_RULES.map((rule) => (
              <li key={rule.label} className={rule.test(form.password) ? 'ok' : ''}>
                {rule.test(form.password) ? '✓' : '○'} {rule.label}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" disabled={busy || (!editing && !passwordOk)}>
          {busy ? 'Saving...' : editing ? 'Save changes' : 'Add employee'}
        </button>
      </div>
    </form>
  );
}