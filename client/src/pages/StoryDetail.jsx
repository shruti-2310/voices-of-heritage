import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, mediaSrc } from '../api';
import { useAuth } from '../AuthContext';
import { StatusBadge, Stars, fmtDate, fmtDuration, sourceOf } from '../components/StoryCard';
import Waveform from '../components/Waveform';
import StoryCard from '../components/StoryCard';

function Rating({ story, user, onRated }) {
  const [hover, setHover] = useState(0);
  const [msg, setMsg] = useState('');
  const own = user && story.user_id === user.id;

  const rate = async (stars) => {
    setMsg('');
    try { onRated(await api(`/stories/${story.id}/rate`, { method: 'POST', body: { stars } })); setMsg('Thank you for your feedback!'); }
    catch (e) { setMsg(e.message); }
  };

  return (
    <div className="rating-box">
      <div><strong>Rating:</strong> <Stars value={story.avg_rating} count={story.rating_count} /></div>
      {!user && <p className="muted">Login to rate this story.</p>}
      {own && <p className="muted">You cannot rate your own story.</p>}
      {user && !own && (
        <>
          <p className="muted" style={{ margin: '.4rem 0 0' }}>{story.my_rating ? 'Your rating (click to change):' : 'How did you like this story?'}</p>
          <div className="star-pick" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} star${n > 1 ? 's' : ''}`}
                className={n <= (hover || story.my_rating || 0) ? 'on' : ''}
                onMouseEnter={() => setHover(n)} onClick={() => rate(n)}>★</button>
            ))}
          </div>
          {msg && <p className="muted" role="status">{msg}</p>}
        </>
      )}
    </div>
  );
}

export default function StoryDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [story, setStory] = useState(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [related, setRelated] = useState([]);
  const counted = useRef(false);

  useEffect(() => {
    counted.current = false;
    setStory(null);
    setProgress(0);
    api(`/stories/${id}`)
      .then((d) => {
        setStory(d.story);
        if (d.story.status === 'approved' && d.story.region) {
          api(`/stories?region=${encodeURIComponent(d.story.region)}&limit=5`)
            .then((r) => setRelated(r.stories.filter((x) => String(x.id) !== String(id)).slice(0, 3)))
            .catch(() => setRelated([]));
        } else setRelated([]);
        const key = `voh_viewed_${id}`;
        if (d.story.status === 'approved' && !sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, '1');
          api(`/stories/${id}/view`, { method: 'POST' }).catch(() => {});
        }
      })
      .catch((e) => setError(e.message));
  }, [id, user?.id]);

  const onPlay = () => {
    if (counted.current || story?.status !== 'approved') return;
    counted.current = true;
    api(`/stories/${id}/play`, { method: 'POST' }).catch(() => {});
  };

  const remove = async () => {
    if (!confirm('Delete this story permanently? This cannot be undone.')) return;
    try { await api(`/stories/${id}`, { method: 'DELETE' }); nav('/dashboard'); } catch (e) { setError(e.message); }
  };

  if (error) {
    return (
      <div className="container page narrow">
        <div className="card center">
          
          <h2>{error}</h2>
          <Link to="/stories" className="btn btn-primary">Browse stories</Link>
        </div>
      </div>
    );
  }
  if (!story) return <div className="container page"><p className="muted">Loading…</p></div>;

  const isOwner = user && story.user_id === user.id;
  const Player = story.media_type === 'video' ? 'video' : 'audio';

  return (
    <div className="container page narrow wide-related">
      <p><Link to={story.media_type === 'video' ? '/watch' : '/stories'}>← {story.media_type === 'video' ? 'All videos' : 'All stories'}</Link></p>

      {story.status !== 'approved' && (
        <div className={`alert ${story.status === 'rejected' ? 'alert-error' : 'alert-warn'}`}>
          <StatusBadge status={story.status} />{' '}
          {story.status === 'pending' ? 'Only you and the admins can see this until it is approved.' : story.admin_note}
        </div>
      )}

      <article className="card">
        <span className="kind-pill">{story.media_type === 'video' ? 'Video story' : 'Audio story'}{story.duration_seconds > 0 && ` · ${fmtDuration(story.duration_seconds)}`}</span>
        <h1>{story.title}</h1>
        <p className="story-meta">
          {[story.region, story.language, story.theme].filter(Boolean).join(' · ')}
        </p>

        {story.media_type === 'video' ? (
          <div className="video-frame">
            <Player src={mediaSrc(story)} controls preload="metadata" onPlay={onPlay} className="media-box" />
          </div>
        ) : (
          <div className="player-card">
            <Waveform seed={story.id} bars={96} progress={progress} />
            <audio
              src={mediaSrc(story)} controls preload="metadata" onPlay={onPlay}
              onTimeUpdate={(e) => setProgress(e.target.duration ? e.target.currentTime / e.target.duration : 0)}
            />
          </div>
        )}

        {story.media_type === 'video' && (
          <div className={`source-note src-${story.source_type || 'interview'}`}>
            <b>{sourceOf(story).label}</b>
            <span>{story.credit || sourceOf(story).note}</span>
            {story.source_url && <a href={story.source_url} target="_blank" rel="noopener noreferrer">View original source ↗</a>}
          </div>
        )}

        {story.description && <p className="story-desc">{story.description}</p>}

        <dl className="facts">
          {story.narrator_name && <><dt>Narrator</dt><dd>{story.narrator_name}{story.narrator_age_group ? ` (${story.narrator_age_group})` : ''}</dd></>}
          <dt>Shared by</dt><dd>{story.storyteller_id ? <Link to={`/storytellers/${story.storyteller_id}`}>{story.contributor_name}</Link> : story.contributor_name}</dd>
          <dt>Added on</dt><dd>{fmtDate(story.created_at)}</dd>
          <dt>Engagement</dt><dd>{story.plays} plays · {story.views} views</dd>
        </dl>

        {story.status === 'approved' && (
          <Rating story={story} user={user} onRated={(r) => setStory({ ...story, ...r })} />
        )}

        {story.tags.length > 0 && (
          <div className="tags">
            {story.tags.map((t) => <Link key={t} to={`/stories?tag=${encodeURIComponent(t)}`} className="tag">#{t}</Link>)}
          </div>
        )}

        {isOwner && (
          <div className="hero-actions">
            <Link to={`/stories/${story.id}/edit`} className="btn btn-outline">Edit details</Link>
            <button className="btn btn-outline" onClick={remove}>Delete</button>
          </div>
        )}
      </article>

      {related.length > 0 && (
        <section className="related">
          <h2 className="section-title">More from {story.region}</h2>
          <div className="grid grid-3">
            {related.map((r) => <StoryCard key={r.id} story={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}
