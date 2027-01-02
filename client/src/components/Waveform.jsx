import { useMemo } from 'react';

// Decorative waveform. Bar heights come from the seed, so the same story always
// draws the same wave. `progress` (0..1) lights up the bars that have been played.
export default function Waveform({ seed = 1, bars = 48, progress = 0 }) {
  const heights = useMemo(() => {
    let s = (Number(seed) || 1) * 9301 + 49297;
    const period = 4 + (Math.abs(Number(seed) || 1) % 5);
    return Array.from({ length: bars }, (_, i) => {
      s = (s * 9301 + 49297) % 233280;
      const r = s / 233280;
      const envelope = 0.3 + 0.7 * Math.abs(Math.sin(i / period + seed));
      return Math.max(0.14, Math.min(1, envelope * (0.45 + 0.55 * r)));
    });
  }, [seed, bars]);

  return (
    <div className="wave" aria-hidden="true">
      {heights.map((h, i) => (
        <i key={i} className={i / bars < progress ? 'on' : ''} style={{ height: `${Math.round(h * 100)}%` }} />
      ))}
    </div>
  );
}
