import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { OUTLINE, REGIONS, X, Y, pts } from '../mapData';

const LINKS = [
  ['North India', 'Central India'], ['North India', 'West India'], ['West India', 'Central India'],
  ['Central India', 'East India'], ['East India', 'North-East India'], ['Central India', 'South India'], ['West India', 'South India'],
];

// Dark theme map: each region is a glowing star, and every story adds a smaller star around it.
export default function StarMap({ counts = {} }) {
  const outline = pts(OUTLINE);
  const small = useMemo(() => {
    const out = [];
    let s = 11;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    Object.entries(REGIONS).forEach(([name, r]) => {
      const n = Math.min(counts[name] || 0, 10);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 10 + rnd() * 24;
        out.push({ x: X(r.at[0]) + Math.cos(a) * d, y: Y(r.at[1]) + Math.sin(a) * d, r: 1.4 + rnd() * 1.4, c: r.neon, k: `${name}-${i}` });
      }
    });
    return out;
  }, [counts]);

  return (
    <div className="map-wrap star-map">
      <svg viewBox="0 0 400 400" role="img" aria-label="Map of India with a glowing star for every region">
        <defs>
          <pattern id="star-dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.3" fill="#6372c4" /></pattern>
          <clipPath id="star-clip"><polygon points={outline} /></clipPath>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect width="400" height="400" fill="url(#star-dots)" clipPath="url(#star-clip)" />
        <g stroke="#ffd56b" strokeOpacity=".4" strokeWidth=".9" strokeDasharray="3 3" fill="none">
          {LINKS.map(([a, b]) => (
            <line key={a + b} x1={X(REGIONS[a].at[0])} y1={Y(REGIONS[a].at[1])} x2={X(REGIONS[b].at[0])} y2={Y(REGIONS[b].at[1])} />
          ))}
        </g>
        <g filter="url(#glow)">
          {small.map((p) => <circle key={p.k} cx={p.x} cy={p.y} r={p.r} fill={p.c} opacity=".9" />)}
          {Object.entries(REGIONS).map(([name, r]) => (
            <circle key={name} cx={X(r.at[0])} cy={Y(r.at[1])} r={4.5 + Math.min(counts[name] || 0, 12) * 0.35} fill={r.neon} />
          ))}
        </g>
      </svg>
      {Object.entries(REGIONS).map(([name, r]) => {
        const n = counts[name];
        return (
          <Link
            key={name}
            to={`/stories?region=${encodeURIComponent(name)}`}
            className={`chip ${r.at[0] > 90 ? 'flip' : ''}`}
            style={{ left: `${(X(r.at[0]) / 400) * 100}%`, top: `${(Y(r.at[1]) / 400) * 100}%`, '--c': r.neon }}
          >
            {name.replace(' India', '')}
            <small>{n != null ? `${n} ${n === 1 ? 'story' : 'stories'}` : 'Listen'}</small>
          </Link>
        );
      })}
    </div>
  );
}
