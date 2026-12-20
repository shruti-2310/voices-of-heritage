import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

const AGE_GROUPS = ['Under 18', '18–30', '31–45', '46–60', '60+'];

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    name: '', email: '', password: '', role: 'contributor', age_group: '', region: '', language: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await register(form);
      nav(u.role === 'contributor' ? '/upload' : '/stories');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-wrap">
      <form className="card auth-card auth-card-wide" onSubmit={submit}>
        <h2>Join Voices of Heritage</h2>
        <p className="muted">It takes less than a minute.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <div className="role-pick">
          <label className={`role-opt ${form.role === 'contributor' ? 'active' : ''}`}>
            <input type="radio" name="role" value="contributor" checked={form.role === 'contributor'} onChange={set('role')} />
            <strong>🎤 Contributor</strong>
            <span>I want to share stories</span>
          </label>
          <label className={`role-opt ${form.role === 'listener' ? 'active' : ''}`}>
            <input type="radio" name="role" value="listener" checked={form.role === 'listener'} onChange={set('role')} />
            <strong>🎧 Listener</strong>
            <span>I want to listen and learn</span>
          </label>
        </div>

        <label htmlFor="name">Full name</label>
        <input id="name" value={form.name} onChange={set('name')} required autoComplete="name" />

        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={form.email} onChange={set('email')} required autoComplete="email" />

        <label htmlFor="password">Password <small>(at least 6 characters)</small></label>
        <input id="password" type="password" value={form.password} onChange={set('password')} required minLength={6} autoComplete="new-password" />

        {form.role === 'contributor' && (
          <>
            <div className="row">
              <div>
                <label htmlFor="age">Age group <small>(optional)</small></label>
                <select id="age" value={form.age_group} onChange={set('age_group')}>
                  <option value="">Prefer not to say</option>
                  {AGE_GROUPS.map((a) => <option key={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="region">Region</label>
                <input id="region" value={form.region} onChange={set('region')} placeholder="e.g. Rajasthan" />
              </div>
            </div>
            <label htmlFor="language">Language spoken</label>
            <input id="language" value={form.language} onChange={set('language')} placeholder="e.g. Hindi, Marwari" />
          </>
        )}

        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="auth-switch">Already registered? <Link to="/login">Login</Link></p>
      </form>
    </section>
  );
}
