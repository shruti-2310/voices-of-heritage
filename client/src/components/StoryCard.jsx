import { Link } from 'react-router-dom';

export const fmtDate = (d) =>
  d ? new Date(d.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';

export function StatusBadge({ status }) {
  const label = { pending: 'Waiting for review', approved: 'Published', rejected: 'Needs changes' }[status] || status;
  return <span className={`badge badge-${status}`}>{label}</span>;
}

export function Stars({ value, count }) {
  if (!count) return <span className="muted">No ratings yet</span>;
  return <span className="stars-static" title={`${value} out of 5`}>★ {value} <small>({count})</small></span>;
}

export default function StoryCard({ story }) {
  return (
    <Link to={`/stories/${story.id}`} className="story-card">
      <div className="story-thumb">{story.media_type === 'video' ? '🎥' : '🎧'}</div>
      <div className="story-body">
        <h3>{story.title}</h3>
        <p className="story-meta">
          {[story.region, story.language, story.theme].filter(Boolean).join(' · ') || 'Oral story'}
        </p>
        {story.narrator_name && <p className="story-narrator">Told by {story.narrator_name}</p>}
        <p className="story-stats">▶ {story.plays} plays · 👁 {story.views} views{story.rating_count > 0 && <> · <Stars value={story.avg_rating} count={story.rating_count} /></>}</p>
      </div>
    </Link>
  );
}
