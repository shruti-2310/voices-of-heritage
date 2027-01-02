import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useTheme } from '../ThemeContext';
import StoryCard from '../components/StoryCard';
import VoiceMap from '../components/VoiceMap';
import Bubbles from '../components/Bubbles';
import NowPlaying from '../components/NowPlaying';
import StarMap from '../components/StarMap';
import Waveform from '../components/Waveform';
import { REGIONS } from '../mapData';

const REGION_CARDS = [
  ['North India', 'Songs of the harvest, partition memories and the fields of Punjab.'],
  ['West India', 'Fishing villages, festivals and the long journeys of Gujarat and Maharashtra.'],
  ['South India', 'Lullabies, temple festivals and recipes passed down through four languages.'],
  ['East India', 'River stories, Durga Puja evenings and the villages of Bengal and Bihar.'],
  ['North-East India', 'Drums, dance and the hill communities that keep oral history alive.'],
  ['Central India', 'Forest folk tales and the oldest songs of the heartland.'],
];

const steps = [
  { title: 'Join', text: 'Create a free account as a Contributor or a Listener.' },
  { title: 'Record or Upload', text: 'Share an audio or video story told by an elder or community member.' },
  { title: 'Add Details', text: 'Tell us the region, language and theme so the story can be found.' },
  { title: 'Review', text: 'Our team checks every story for authenticity and consent.' },
  { title: 'Listen', text: 'Approved stories become public for everyone to explore.' },
];

const why = [
  { title: 'Stories are vanishing', text: 'When an elder passes away, a whole library of memories goes with them.' },
  { title: 'Generations are drifting', text: 'Modern life leaves little time for grandparents to pass on what they know.' },
  { title: 'One home for all voices', text: 'A single, organised archive for regional, cultural and personal histories.' },
];

const n_seed = (k) => [...k].reduce((a, c) => a + c.charCodeAt(0), 0);

export default function Home() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const dark = theme === 'dark';
  const [stats, setStats] = useState(null);
  const [latest, setLatest] = useState([]);
  const [counts, setCounts] = useState({});

  useEffect(() => {
    api('/public-stats').then(setStats).catch(() => {});
    api('/stories?limit=4').then((d) => setLatest(d.stories)).catch(() => {});
    // Story count per region, for the map and the region cards.
    api('/categories')
      .then((c) => Promise.all(c.region.map((r) =>
        api(`/stories?region=${encodeURIComponent(r.name)}&limit=1`).then((d) => [r.name, d.total]).catch(() => [r.name, null]))))
      .then((pairs) => setCounts(Object.fromEntries(pairs.filter(([, n]) => n != null))))
      .catch(() => {});
  }, []);

  const featured = latest[0];
  const rest = latest.slice(dark || !featured ? 0 : 1, dark ? 3 : 4);
  const shareLink = user?.role === 'contributor' ? '/upload' : '/register';

  return (
    <>
      <section className="hero">
        <div className="hero-ribbon" aria-hidden="true"><Waveform seed={7} bars={110} /></div>
        <div className="container hero-grid">
          <div>
            <p className="eyebrow"><i className="eyebrow-dash" />{dark ? 'A constellation of memories' : 'Stories from six regions'}</p>
            {dark
              ? <h1>Every voice<br />is a <em>star.</em></h1>
              : <h1>Every region has <em>a voice.</em> <span className="eq" aria-hidden="true"><i /><i /><i /><i /><i /></span></h1>}
            <p className="lead">
              {dark
                ? 'Each story an elder tells lights a new star over the place it came from. Follow the constellation across India, and listen.'
                : 'Record, upload and keep the stories of your elders in audio or video. Tap a region to listen or watch, told in the voices that lived them.'}
            </p>
            <div className="hero-actions">
              {user ? (
                <>
                  {user.role === 'contributor' && <Link to="/upload" className="btn btn-primary btn-lg">Share a Story</Link>}
                  {user.role === 'admin' && <Link to="/admin" className="btn btn-primary btn-lg">Open admin dashboard</Link>}
                  <Link to="/stories" className={`btn btn-lg ${user.role === 'listener' ? 'btn-primary' : 'btn-outline'}`}>Browse stories</Link>
                </>
              ) : (
                <>
                  <Link to="/stories" className="btn btn-primary btn-lg">Start listening</Link>
                  <Link to="/register" className="btn btn-outline btn-lg">Share a Story</Link>
                </>
              )}
            </div>
            {!dark && <NowPlaying story={latest[0]} />}
          </div>
          <div className="hero-stage">
            {dark ? <StarMap counts={counts} /> : <VoiceMap counts={counts} />}
            <Bubbles stories={latest.slice(0, 3)} />
          </div>
        </div>
      </section>

      {stats && (
        <section className="stats-band">
          <div className="container grid grid-4">
            <div className="stat"><b>{stats.stories}</b><span>Stories archived</span></div>
            <div className="stat"><b>{stats.contributors}</b><span>Contributors</span></div>
            <div className="stat"><b>{stats.languages}</b><span>Languages</span></div>
            <div className="stat"><b>{stats.plays}</b><span>Plays</span></div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>Walk through the regions</h2>
            <p className="muted section-note">Each region has its own voice, language and way of telling a story.</p>
          </div>
          <div className="grid grid-3">
            {REGION_CARDS.map(([name, blurb]) => {
              const r = REGIONS[name];
              const n = counts[name];
              return (
                <Link key={name} to={`/stories?region=${encodeURIComponent(name)}`} className="region-card" style={{ '--rc': r.neon }}>
                  <div className="region-head" style={{ '--tone': r.tone }}><Waveform seed={r.key.length * 7 + n_seed(r.key)} bars={44} /></div>
                  <div className="region-body">
                    <h3>{name}</h3>
                    <p>{blurb}</p>
                    <div className="region-foot"><span>{n != null ? `${n} ${n === 1 ? 'story' : 'stories'}` : 'Explore'}</span><span>Listen →</span></div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {rest.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <div className="section-head">
              <h2>{dark ? 'Newly lit stars' : 'Latest stories'}</h2>
              <Link to="/stories" className="btn btn-outline">Browse all stories →</Link>
            </div>
            <div className="grid grid-3">{rest.map((s) => <StoryCard key={s.id} story={s} />)}</div>
          </div>
        </section>
      )}

      {dark ? (
        <section className="section">
          <div className="container">
            <div className="cta-card">
              <h2>Someone you know has a star to add.</h2>
              <p>Record an elder's story on any phone. It takes a few minutes and lasts generations.</p>
              <Link to={shareLink} className="btn btn-primary btn-lg">Record a story</Link>
            </div>
          </div>
        </section>
      ) : featured && (
        <section className="feature">
          <div className="container feature-grid">
            <div>
              <p className="eyebrow"><i className="eyebrow-dash" />Newest in the archive</p>
              <h2>{featured.title}</h2>
              <p>
                {[featured.region, featured.language, featured.theme].filter(Boolean).join(' · ')}
                {featured.narrator_name && <><br />Told by {featured.narrator_name}</>}
              </p>
              <Link to={`/stories/${featured.id}`} className="btn btn-primary btn-lg">Listen now</Link>
            </div>
            <div className="feature-player">
              <Waveform seed={featured.id} bars={84} progress={0.4} />
              <div className="feature-meta">
                <span>{featured.media_type === 'video' ? 'Video story' : 'Audio story'}</span>
                <span>{featured.plays} plays · {featured.views} views</span>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <h2 className="section-title">Record. Upload. Keep. Share.</h2>
          <div className="grid grid-4 caps">
            {[
              ['Record in your browser', 'Press one button and speak or film. No app, no editing tools needed.', <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>],
              ['Upload audio or video', 'Already have a recording on your phone? Add it with a title, region and language.', <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></>],
              ['Stored safely', 'Every story is reviewed, then kept in cloud storage so it outlives a phone or a hard disk.', <><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>],
              ['Listen or watch anywhere', 'Search by region, language or theme, then play any story on any device.', <><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M10 9l5 3-5 3zM8 21h8" /></>],
            ].map(([t, d, icon]) => (
              <div className="cap" key={t}>
                <span className="cap-icon"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg></span>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="section-title">Why this matters</h2>
          <div className="grid grid-3">
            {why.map((w) => (
              <div className="card" key={w.title}>
                <h3>{w.title}</h3>
                <p>{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <h2 className="section-title">How it works</h2>
          <div className="grid grid-5">
            {steps.map((s, i) => (
              <div className="step" key={s.title}>
                <div className="step-icon">{String(i + 1).padStart(2, '0')}</div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
