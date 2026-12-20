import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(form.email, form.password);
      nav(u.role === 'admin' ? '/admin' : u.role === 'contributor' ? '/dashboard' : '/stories');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h2>Welcome back</h2>
        <p className="muted">Login to share or explore stories.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={form.email} onChange={set('email')} required autoComplete="email" />

        <label htmlFor="password">Password</label>
        <input id="password" type="password" value={form.password} onChange={set('password')} required autoComplete="current-password" />

        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Login'}
        </button>
        <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
      </form>
    </section>
  );
}
