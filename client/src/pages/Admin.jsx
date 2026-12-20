import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, mediaSrc } from '../api';
import { StatusBadge, fmtDate } from '../components/StoryCard';

const TABS = [
  ['overview', '📊 Overview'],
  ['review', '📝 Review queue'],
  ['stories', '📚 All stories'],
  ['categories', '🏷️ Categories & tags'],
  ['users', '👥 Users'],
];

export default function Admin() {
  const [tab, setTab] = useState('overview');
  return (
    <div className="container page">
      <h1>Admin dashboard</h1>
      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'review' && <Review />}
      {tab === 'stories' && <AllStories />}
      {tab === 'categories' && <Categories />}
      {tab === 'users' && <Users />}
    </div>
  );
}

/* ---------- Overview / KPIs ---------- */
function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="card">
      <h3>{title}</h3>
      {rows.length === 0 ? <p className="muted">No data yet</p> : rows.map((r) => (
        <div className="bar-row" key={r.name}>
          <span>{r.name}</span>
          <div className="bar"><i style={{ width: `${(r.count / max) * 100}%` }} /></div>
          <b>{r.count}</b>
        </div>
      ))}
    </div>
  );
}

function Overview() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/admin/stats').then(setS).catch((e) => setError(e.message)); }, []);
  if (error) return <div className="alert alert-error">{error}</div>;
  if (!s) return <p className="muted">Loading…</p>;

  const tiles = [
    [s.stories.approved, 'Stories archived'],
    [s.stories.pending, 'Waiting for review'],
    [s.users.active_contributors, 'Active contributors'],
    [s.engagement.plays, 'Total plays'],
    [s.engagement.views, 'Total views'],
    [s.approval_rate === null ? '—' : `${s.approval_rate}%`, 'Approval rate'],
    [s.satisfaction.ratings ? `★ ${s.satisfaction.average}/5` : '—', `User satisfaction (${s.satisfaction.ratings} ratings${s.satisfaction.satisfied_pct !== null ? `, ${s.satisfaction.satisfied_pct}% happy` : ''})`],
    [s.users.contributors, 'Registered contributors'],
    [s.users.listeners, 'Registered listeners'],
  ];

  return (
    <>
      <div className="grid grid-4 stat-row">
        {tiles.map(([v, l]) => <div className="stat" key={l}><b>{v}</b><span>{l}</span></div>)}
      </div>
      <div className="grid grid-3">
        <Bars title="By language" rows={s.by_language} />
        <Bars title="By region" rows={s.by_region} />
        <Bars title="By theme" rows={s.by_theme} />
      </div>
      <div className="card" style={{ marginTop: '1.2rem' }}>
        <h3>Most popular stories</h3>
        {s.top_stories.length === 0 ? <p className="muted">No published stories yet</p> : (
          <ol>{s.top_stories.map((t) => (
            <li key={t.id}><Link to={`/stories/${t.id}`}>{t.title}</Link> — ▶ {t.plays} · 👁 {t.views}</li>
          ))}</ol>
        )}
      </div>
    </>
  );
}

/* ---------- Review queue ---------- */
function Review() {
  const [stories, setStories] = useState(null);
  const [notes, setNotes] = useState({});
  const [error, setError] = useState('');

  const load = useCallback(() => api('/admin/stories?status=pending').then((d) => setStories(d.stories)).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const decide = async (s, status) => {
    setError('');
    try {
      await api(`/admin/stories/${s.id}/review`, { method: 'PATCH', body: { status, note: notes[s.id] } });
      load();
    } catch (e) { setError(e.message); }
  };

  if (!stories) return <p className="muted">{error || 'Loading…'}</p>;
  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {stories.length === 0 && (
        <div className="card center"><div className="big-icon">🎉</div><h3>All caught up</h3><p className="muted">No stories are waiting for review.</p></div>
      )}
      {stories.map((s) => {
        const Player = s.media_type === 'video' ? 'video' : 'audio';
        return (
          <div className="card" key={s.id}>
            <h3>{s.title}</h3>
            <p className="story-meta">
              {[s.region, s.language, s.theme].filter(Boolean).join(' · ')} · by {s.contributor_name} ({s.contributor_email}) · {fmtDate(s.created_at)}
            </p>
            <Player src={mediaSrc(s)} controls preload="metadata" className={s.media_type === 'video' ? 'media-box' : 'audio-player'} />
            {s.description && <p>{s.description}</p>}
            <p className="muted">
              Narrator: {s.narrator_name || 'not given'}{s.narrator_age_group ? ` (${s.narrator_age_group})` : ''} ·
              Consent: {s.consent_given ? '✅ confirmed' : '❌ missing'}
              {s.tags.length > 0 && ` · Tags: ${s.tags.join(', ')}`}
            </p>
            <label htmlFor={`n${s.id}`}>Note to contributor <small>(required when rejecting)</small></label>
            <input id={`n${s.id}`} value={notes[s.id] || ''} onChange={(e) => setNotes({ ...notes, [s.id]: e.target.value })} placeholder="e.g. Audio is unclear, please re-record" />
            <div className="hero-actions">
              <button className="btn btn-primary" onClick={() => decide(s, 'approved')}>✓ Approve &amp; publish</button>
              <button className="btn btn-outline" onClick={() => decide(s, 'rejected')}>✕ Reject</button>
            </div>
          </div>
        );
      })}
    </>
  );
}

/* ---------- All stories ---------- */
function AllStories() {
  const [status, setStatus] = useState('');
  const [stories, setStories] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api(`/admin/stories${status ? `?status=${status}` : ''}`).then((d) => setStories(d.stories)).catch((e) => setError(e.message)), [status]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn) => { setError(''); try { await fn(); load(); } catch (e) { setError(e.message); } };
  const unpublish = (s) => act(() => api(`/admin/stories/${s.id}/review`, { method: 'PATCH', body: { status: 'pending' } }));
  const remove = (s) => confirm(`Delete “${s.title}” permanently?`) && act(() => api(`/stories/${s.id}`, { method: 'DELETE' }));

  return (
    <>
      <div className="seg">
        {[['', 'All'], ['pending', 'Pending'], ['approved', 'Published'], ['rejected', 'Rejected']].map(([k, l]) => (
          <button key={k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>
        ))}
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {!stories ? <p className="muted">Loading…</p> : (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Title</th><th>Contributor</th><th>Status</th><th>Added</th><th /></tr></thead>
            <tbody>
              {stories.length === 0 && <tr><td colSpan="5" className="muted">No stories</td></tr>}
              {stories.map((s) => (
                <tr key={s.id}>
                  <td><Link to={`/stories/${s.id}`}>{s.title}</Link></td>
                  <td>{s.contributor_name}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>{fmtDate(s.created_at)}</td>
                  <td className="actions">
                    {s.status === 'approved' && <button className="btn btn-outline btn-sm" onClick={() => unpublish(s)}>Unpublish</button>}
                    <button className="btn btn-outline btn-sm" onClick={() => remove(s)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ---------- Categories & tags ---------- */
function Categories() {
  const [cats, setCats] = useState({ region: [], language: [], theme: [] });
  const [tags, setTags] = useState([]);
  const [draft, setDraft] = useState({ region: '', language: '', theme: '' });
  const [newTag, setNewTag] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/categories').then(setCats).catch((e) => setError(e.message));
    api('/admin/tags').then((d) => setTags(d.tags)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn) => { setError(''); try { await fn(); load(); } catch (e) { setError(e.message); } };
  const add = (type) => draft[type].trim() && act(async () => {
    await api('/admin/categories', { method: 'POST', body: { type, name: draft[type] } });
    setDraft({ ...draft, [type]: '' });
  });

  const titles = { region: 'Regions', language: 'Languages', theme: 'Themes' };
  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="grid grid-3">
        {Object.keys(titles).map((type) => (
          <div className="card" key={type}>
            <h3>{titles[type]}</h3>
            <form className="inline-add" onSubmit={(e) => { e.preventDefault(); add(type); }}>
              <input value={draft[type]} onChange={(e) => setDraft({ ...draft, [type]: e.target.value })} placeholder="Add new…" aria-label={`New ${type}`} />
              <button className="btn btn-primary btn-sm">Add</button>
            </form>
            <ul className="chip-list">
              {cats[type].map((c) => (
                <li key={c.id}>{c.name} <button aria-label={`Remove ${c.name}`} onClick={() => confirm(`Remove “${c.name}” from the list? Existing stories keep it.`) && act(() => api(`/admin/categories/${c.id}`, { method: 'DELETE' }))}>✕</button></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="card" style={{ marginTop: '1.2rem' }}>
        <h3>Tags</h3>
        <form className="inline-add" onSubmit={(e) => { e.preventDefault(); newTag.trim() && act(async () => { await api('/admin/tags', { method: 'POST', body: { name: newTag } }); setNewTag(''); }); }}>
          <input value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Add a tag…" aria-label="New tag" />
          <button className="btn btn-primary btn-sm">Add tag</button>
        </form>
        {tags.length === 0 ? <p className="muted">No tags yet</p> : (
          <ul className="chip-list">
            {tags.map((t) => (
              <li key={t.id}>#{t.name} <small>({t.uses})</small> <button aria-label={`Delete tag ${t.name}`} onClick={() => confirm(`Delete tag “${t.name}”?`) && act(() => api(`/admin/tags/${t.id}`, { method: 'DELETE' }))}>✕</button></li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/* ---------- Users ---------- */
function Users() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api('/admin/users').then((d) => setUsers(d.users)).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (u) => {
    setError('');
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { is_active: !u.is_active } }); load(); } catch (e) { setError(e.message); }
  };

  if (!users) return <p className="muted">{error || 'Loading…'}</p>;
  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Stories</th><th>Joined</th><th>Access</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.story_count}</td><td>{fmtDate(u.created_at)}</td>
                <td>
                  {u.role === 'admin' ? <span className="muted">—</span> : (
                    <button className={`btn btn-sm ${u.is_active ? 'btn-outline' : 'btn-primary'}`} onClick={() => toggle(u)}>
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
