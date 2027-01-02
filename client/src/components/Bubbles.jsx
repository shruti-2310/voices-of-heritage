import { Link } from 'react-router-dom';

// Floating "someone is telling a story" bubbles around the hero map.
const SPOTS = ['b1', 'b2', 'b3'];

export default function Bubbles({ stories = [] }) {
  return stories.map((s, i) => {
    const video = s.media_type === 'video';
    const who = s.narrator_name || 'Someone';
    return (
      <Link key={s.id} to={`/stories/${s.id}`} className={`bubble ${SPOTS[i]}`} style={{ animationDelay: `${i * -1.6}s` }}>
        <span className="bubble-ico" aria-hidden="true">
          {video
            ? <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="13" height="12" rx="2.5" /><path d="M16 10l5-3v10l-5-3z" /></svg>
            : <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
        </span>
        <span className="bubble-text">
          <b>{s.title}</b>
          <small>{who}{s.region ? ` · ${s.region.replace(' India', '')}` : ''}</small>
        </span>
        <span className="bubble-eq" aria-hidden="true"><i /><i /><i /></span>
      </Link>
    );
  });
}
