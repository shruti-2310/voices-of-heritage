import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';

const AGE_GROUPS = ['Under 18', '18–30', '31–45', '46–60', '60+'];

export default function EditStory() {
  const { id } = useParams();
  const nav = useNavigate();
  const [cats, setCats] = useState({ region: [], language: [], theme: [] });
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/categories').then(setCats).catch(() => {});
    api(`/stories/${id}`)
      .then(({ story: s }) => setForm({
        title: s.title || '', description: s.description || '', region: s.region || '', language: s.language || '',
        theme: s.theme || '', narrator_name: s.narrator_name || '', narrator_age_group: s.narrator_age_group || '',
        tags: s.tags.join(', '), status: s.status,
      }))
      .catch((e) => setError(e.message));
  }, [id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api(`/stories/${id}`, { method: 'PUT', body: form });
      nav('/dashboard');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (!form) return <div className="container page">{error ? <div className="alert alert-error">{error}</div> : <p className="muted">Loading…</p>}</div>;

  const options = (type) => (
    <>
      <option value="">Not specified</option>
      {/* keep the story's current value selectable even if admin later removed it from the list */}
      {form[type] && !cats[type].some((c) => c.name === form[type]) && <option>{form[type]}</option>}
      {cats[type].map((c) => <option key={c.id}>{c.name}</option>)}
    </>
  );

  return (
    <div className="container page narrow">
      <Link to="/dashboard">← My stories</Link>
      <h1>Edit story details</h1>
      <div className="alert alert-warn">After you save, the story goes back to “waiting for review”. To change the recording itself, please submit a new story.</div>

      <form className="card" onSubmit={submit}>
        <label htmlFor="title">Title *</label>
        <input id="title" value={form.title} onChange={set('title')} required maxLength={150} />

        <label htmlFor="desc">Description</label>
        <textarea id="desc" rows={4} value={form.description} onChange={set('description')} />

        <div className="row3">
          <div><label htmlFor="region">Region</label><select id="region" value={form.region} onChange={set('region')}>{options('region')}</select></div>
          <div><label htmlFor="language">Language</label><select id="language" value={form.language} onChange={set('language')}>{options('language')}</select></div>
          <div><label htmlFor="theme">Theme</label><select id="theme" value={form.theme} onChange={set('theme')}>{options('theme')}</select></div>
        </div>

        <label htmlFor="tags">Tags <small>(comma separated)</small></label>
        <input id="tags" value={form.tags} onChange={set('tags')} />

        <div className="row">
          <div><label htmlFor="nn">Narrator's name</label><input id="nn" value={form.narrator_name} onChange={set('narrator_name')} /></div>
          <div>
            <label htmlFor="na">Narrator's age group</label>
            <select id="na" value={form.narrator_age_group} onChange={set('narrator_age_group')}>
              <option value="">Prefer not to say</option>
              {AGE_GROUPS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Saving…' : 'Save and resubmit for review'}</button>
      </form>
    </div>
  );
}
