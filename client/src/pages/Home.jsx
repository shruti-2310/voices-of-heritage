import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import StoryCard from '../components/StoryCard';

const steps = [
  { icon: '📝', title: 'Join', text: 'Create a free account as a Contributor or a Listener.' },
  { icon: '🎤', title: 'Record or Upload', text: 'Share an audio or video story told by an elder or community member.' },
  { icon: '🏷️', title: 'Add Details', text: 'Tell us the region, language and theme so the story can be found.' },
  { icon: '✅', title: 'Review', text: 'Our team checks every story for authenticity and consent.' },
  { icon: '🎧', title: 'Listen', text: 'Approved stories become public for everyone to explore.' },
];

const why = [
  { title: 'Stories are vanishing', text: 'When an elder passes away, a whole library of memories goes with them.' },
  { title: 'Generations are drifting', text: 'Modern life leaves little time for grandparents to pass on what they know.' },
  { title: 'One home for all voices', text: 'A single, organised archive for regional, cultural and personal histories.' },
];

export default function Home() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [latest, setLatest] = useState([]);
  useEffect(() => {
    api('/public-stats').then(setStats).catch(() => {});
    api('/stories?limit=3').then((d) => setLatest(d.stories)).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <p className="eyebrow">Digital Oral History Archive</p>
          <h1>Every elder is a living library.<br />Let their voices live on.</h1>
          <p className="lead">
            Voices of Heritage preserves traditional stories, life experiences and cultural memories
            — recorded in the speaker's own voice — for the generations still to come.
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
                <Link to="/register" className="btn btn-primary btn-lg">Share a Story</Link>
                <Link to="/stories" className="btn btn-outline btn-lg">Listen to stories</Link>
              </>
            )}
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

      {latest.length > 0 && (
        <section className="section">
          <div className="container">
            <h2 className="section-title">Latest stories</h2>
            <div className="grid grid-3">{latest.map((s) => <StoryCard key={s.id} story={s} />)}</div>
            <p className="center" style={{ marginTop: '1.5rem' }}><Link to="/stories" className="btn btn-outline">Browse all stories →</Link></p>
          </div>
        </section>
      )}

      <section className="section section-alt">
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

      <section className="section">
        <div className="container">
          <h2 className="section-title">How it works</h2>
          <div className="grid grid-5">
            {steps.map((s, i) => (
              <div className="step" key={s.title}>
                <div className="step-icon">{s.icon}</div>
                <h3>{i + 1}. {s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
