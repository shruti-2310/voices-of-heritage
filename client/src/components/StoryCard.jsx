import { Link } from 'react-router-dom';
import { assetUrl } from '../api';
import Waveform from './Waveform';
import { neonFor, regionKey } from '../mapData';

export const fmtDate = (d) =>
  d ? new Date(d.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';

// 75 -> "1:15"
export const fmtDuration = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');

// Where a video comes from. Storyteller recordings have no source_type.
export const SOURCES = {
  footage: { label: 'Open footage', note: 'A real clip filmed by someone else and shared under an open licence. The filmmaker is credited.' },
  ai: { label: 'AI-generated', note: 'Made by the archive: an animated title card with an AI voice. It is not footage of a real person.' },
  interview: { label: 'Storyteller recording', note: 'Recorded and shared by the storyteller or their family.' },
};
export const sourceOf = (s) => (s.media_type === 'video' ? SOURCES[s.source_type] || SOURCES.interview : null);

export function StatusBadge({ status }) {
  const label = { pending: 'Waiting for review', approved: 'Published', rejected: 'Needs changes' }[status] || status;
  return <span className={`badge badge-${status}`}>{label}</span>;
}

export function Stars({ value, count }) {
  if (!count) return <span className="muted">No ratings yet</span>;
  return <span className="stars-static" title={`${value} out of 5`}>★ {value} <small>({count})</small></span>;
}

const MicIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
const CamIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="6" width="13" height="12" rx="2.5" /><path d="M16 10l5-3v10l-5-3z" />
  </svg>
);

export default function StoryCard({ story }) {
  const key = regionKey(story.region, story.id);
  const video = story.media_type === 'video';
  const thumb = video && story.status === 'approved' ? assetUrl(story.thumb_url) : null;
  const src = sourceOf(story);
  const who = story.narrator_name || story.contributor_name || 'Unknown narrator';
  return (
    <Link to={`/stories/${story.id}`} className={`story-card ${video ? 'is-video' : 'is-audio'}`} style={{ '--rc': neonFor(key) }}>
      {thumb && (
        <div className="story-thumb">
          <img src={thumb} alt="" loading="lazy" />
          <span className="story-play" aria-hidden="true" />
          {story.duration_seconds > 0 && <span className="dur">{fmtDuration(story.duration_seconds)}</span>}
          <span className={`src-tag src-${story.source_type || 'interview'}`}>{src.label}</span>
        </div>
      )}
      <p className="story-meta">
        <span className="kind">{video ? <CamIcon /> : <MicIcon />}{video ? 'Video' : 'Audio'}</span>
        {[story.region, story.language].filter(Boolean).join(' · ')}
      </p>
      <h3>{story.title}</h3>
      {story.description && <p className="story-quote">{story.description}</p>}
      {!thumb && (
        <div className="story-voice">
          <span className="story-play" aria-hidden="true" />
          {video ? <span className="watch">Watch story</span> : <Waveform seed={story.id} bars={30} progress={0} />}
          {story.duration_seconds > 0 && <span className="dur-pill">{fmtDuration(story.duration_seconds)}</span>}
        </div>
      )}
      <p className="story-by">{who}{story.rating_count > 0 && <b>★ {story.avg_rating}</b>}</p>
    </Link>
  );
}
