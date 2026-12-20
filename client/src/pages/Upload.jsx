import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Recorder from '../components/Recorder';

const AGE_GROUPS = ['Under 18', '18–30', '31–45', '46–60', '60+'];
const EMPTY = {
  title: '', description: '', region: '', language: '', theme: '',
  narrator_name: '', narrator_age_group: '', tags: '', consent: false,
};

export default function Upload() {
  const [cats, setCats] = useState({ region: [], language: [], theme: [] });
  const [mode, setMode] = useState('file'); // file | record
  const [media, setMedia] = useState(null); // { file, kind }
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => { api('/categories').then(setCats).catch(() => {}); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const pickFile = (e) => {
    const f = e.target.files[0];
    if (!f) return setMedia(null);
    setMedia({ file: f, kind: f.type.startsWith('video/') ? 'video' : 'audio' });
  };

  const switchMode = (m) => { setMode(m); setMedia(null); setError(''); };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!media) return setError('Please choose a file or record your story first.');
    if (!form.consent) return setError('Please confirm that the narrator has given consent.');

    const fd = new FormData();
    fd.append('media_type', media.kind);
    Object.entries(form).forEach(([k, v]) => fd.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : v));
    fd.append('media', media.file); // file last so text fields are parsed first

    setBusy(true);
    try {
      const d = await api('/stories', { method: 'POST', formData: fd });
      setDone(d.story);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const again = () => { setDone(null); setForm(EMPTY); setMedia(null); setMode('file'); };

  if (done) {
    return (
      <div className="container page narrow">
        <div className="card center">
          <div className="big-icon">🙏</div>
          <h1>Thank you for sharing</h1>
          <p>
            <strong>“{done.title}”</strong> has been submitted and is now <strong>waiting for review</strong>.
            Once an admin approves it, it will appear in the public archive.
          </p>
          <div className="hero-actions" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary btn-lg" onClick={again}>Share another story</button>
            <Link to="/" className="btn btn-outline btn-lg">Back to home</Link>
          </div>
        </div>
      </div>
    );
  }

  const options = (type, placeholder) => (
    <>
      <option value="">{placeholder}</option>
      {cats[type].map((c) => <option key={c.id}>{c.name}</option>)}
    </>
  );

  return (
    <div className="container page narrow">
      <h1>Share a story</h1>
      <p className="muted">Record a new story or upload one you already have. Takes about five minutes.</p>

      <form onSubmit={submit}>
        <section className="card">
          <h2>Step 1 · The recording</h2>
          <div className="seg">
            <button type="button" className={mode === 'file' ? 'on' : ''} onClick={() => switchMode('file')}>📁 Upload a file</button>
            <button type="button" className={mode === 'record' ? 'on' : ''} onClick={() => switchMode('record')}>🎙️ Record now</button>
          </div>

          {mode === 'file' ? (
            <>
              <label htmlFor="file">Audio or video file <small>(max 200 MB)</small></label>
              <input id="file" type="file" accept="audio/*,video/*" onChange={pickFile} />
              {media && <p className="muted">Selected: {media.file.name} ({(media.file.size / 1048576).toFixed(1)} MB)</p>}
            </>
          ) : (
            <Recorder onRecorded={(file, kind) => setMedia(file ? { file, kind } : null)} />
          )}
        </section>

        <section className="card">
          <h2>Step 2 · About the story</h2>
          <label htmlFor="title">Title *</label>
          <input id="title" value={form.title} onChange={set('title')} required maxLength={150} placeholder="e.g. How my grandmother celebrated Diwali in the village" />

          <label htmlFor="desc">Short description</label>
          <textarea id="desc" rows={4} value={form.description} onChange={set('description')} placeholder="What is this story about?" />

          <div className="row3">
            <div>
              <label htmlFor="region">Region / Community</label>
              <select id="region" value={form.region} onChange={set('region')}>{options('region', 'Select region')}</select>
            </div>
            <div>
              <label htmlFor="language">Language</label>
              <select id="language" value={form.language} onChange={set('language')}>{options('language', 'Select language')}</select>
            </div>
            <div>
              <label htmlFor="theme">Theme</label>
              <select id="theme" value={form.theme} onChange={set('theme')}>{options('theme', 'Select theme')}</select>
            </div>
          </div>

          <label htmlFor="tags">Tags <small>(comma separated, optional)</small></label>
          <input id="tags" value={form.tags} onChange={set('tags')} placeholder="diwali, village, family" />
        </section>

        <section className="card">
          <h2>Step 3 · The narrator</h2>
          <div className="row">
            <div>
              <label htmlFor="nn">Narrator's name</label>
              <input id="nn" value={form.narrator_name} onChange={set('narrator_name')} placeholder="Who is telling the story?" />
            </div>
            <div>
              <label htmlFor="na">Narrator's age group <small>(optional)</small></label>
              <select id="na" value={form.narrator_age_group} onChange={set('narrator_age_group')}>
                <option value="">Prefer not to say</option>
                {AGE_GROUPS.map((a) => <option key={a}>{a}</option>)}
              </select>
            </div>
          </div>

          <label className="check">
            <input type="checkbox" checked={form.consent} onChange={set('consent')} />
            <span>
              I confirm the narrator knows this story will be stored in a public archive and has freely
              agreed to share it. I have read the <Link to="/about" target="_blank">consent guidelines</Link>.
            </span>
          </label>
        </section>

        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Uploading… please wait' : 'Submit for review'}
        </button>
      </form>
    </div>
  );
}
