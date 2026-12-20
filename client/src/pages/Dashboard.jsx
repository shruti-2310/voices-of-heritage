import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { StatusBadge, fmtDate } from '../components/StoryCard';

export default function Dashboard() {
  const { user } = useAuth();
  const [stories, setStories] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/stories/mine').then((d) => setStories(d.stories)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const remove = async (s) => {
    if (!confirm(`Delete “${s.title}” permanently?`)) return;
    try { await api(`/stories/${s.id}`, { method: 'DELETE' }); load(); } catch (e) { setError(e.message); }
  };

  const count = (st) => (stories || []).filter((s) => s.status === st).length;
  const plays = (stories || []).reduce((a, s) => a + s.plays, 0);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>My stories</h1>
          <p className="muted">Welcome, {user.name}. Track every story you have shared.</p>
        </div>
        <Link to="/upload" className="btn btn-primary btn-lg">+ Share a story</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!stories ? <p className="muted">Loading…</p> : (
        <>
          <div className="grid grid-4 stat-row">
            <div className="stat"><b>{stories.length}</b><span>Total stories</span></div>
            <div className="stat"><b>{count('approved')}</b><span>Published</span></div>
            <div className="stat"><b>{count('pending')}</b><span>Waiting for review</span></div>
            <div className="stat"><b>{plays}</b><span>Total plays</span></div>
          </div>

          {stories.length === 0 ? (
            <div className="card center">
              <div className="big-icon">🎤</div>
              <h3>You have not shared a story yet</h3>
              <p className="muted">Ask an elder in your family for a memory, and record it.</p>
              <Link to="/upload" className="btn btn-primary">Share your first story</Link>
            </div>
          ) : stories.map((s) => (
            <div className="card my-story" key={s.id}>
              <div className="my-story-main">
                <h3><Link to={`/stories/${s.id}`}>{s.title}</Link></h3>
                <p className="story-meta">
                  {s.media_type === 'video' ? '🎥 Video' : '🎧 Audio'} · {fmtDate(s.created_at)}
                  {s.status === 'approved' && ` · ▶ ${s.plays} · 👁 ${s.views}${s.rating_count ? ` · ★ ${s.avg_rating} (${s.rating_count})` : ''}`}
                </p>
                <StatusBadge status={s.status} />
                {s.status === 'rejected' && s.admin_note && <p className="alert alert-error note">Admin note: {s.admin_note}</p>}
              </div>
              <div className="my-story-actions">
                <Link className="btn btn-outline btn-sm" to={`/stories/${s.id}`}>View</Link>
                <Link className="btn btn-outline btn-sm" to={`/stories/${s.id}/edit`}>Edit</Link>
                <button className="btn btn-outline btn-sm" onClick={() => remove(s)}>Delete</button>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
