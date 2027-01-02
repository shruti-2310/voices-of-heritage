import { Link } from 'react-router-dom';
import { OUTLINE, REGIONS, X, Y, pts } from '../mapData';

// Light theme map: each region is a flat colour with sound rings that grow with
// the number of stories told there.
export default function VoiceMap({ counts = {} }) {
  const outline = pts(OUTLINE);
  return (
    <div className="map-wrap voice-map">
      <svg viewBox="0 0 400 400" role="img" aria-label="Map of India showing where the stories come from">
        <defs><clipPath id="voice-clip"><polygon points={outline} /></clipPath></defs>
        <g clipPath="url(#voice-clip)">
          {Object.entries(REGIONS).map(([name, r]) => (
            <Link key={name} to={`/stories?region=${encodeURIComponent(name)}`} aria-label={`${name} stories`}>
              <polygon className="region-shape" points={pts(r.poly)} fill={r.tone} />
            </Link>
          ))}
        </g>
        <polygon points={outline} fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" pointerEvents="none" />
        {Object.entries(REGIONS).map(([name, r]) => {
          const cx = X(r.at[0]), cy = Y(r.at[1]), n = counts[name] || 1;
          return (
            <g key={name} pointerEvents="none" fill="none" stroke="#fff">
              {[1, 2, 3].map((k) => <circle key={k} className="ring" cx={cx} cy={cy} r={6 + k * (5 + Math.min(n, 6))} strokeWidth="1.6" opacity={0.75 - k * 0.2} />)}
              <circle cx={cx} cy={cy} r="4.5" fill="#fff" stroke="none" />
            </g>
          );
        })}
      </svg>
      {Object.entries(REGIONS).map(([name, r]) => {
        const n = counts[name];
        return (
          <Link
            key={name}
            to={`/stories?region=${encodeURIComponent(name)}`}
            className="chip"
            style={{ left: `${(X(r.at[0]) / 400) * 100}%`, top: `${(Y(r.at[1]) / 400) * 100 + 7}%` }}
          >
            {name.replace(' India', '')}
            {n != null && <small>{n} {n === 1 ? 'story' : 'stories'}</small>}
          </Link>
        );
      })}
    </div>
  );
}
