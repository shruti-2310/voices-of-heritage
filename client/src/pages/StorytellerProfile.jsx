import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import StoryCard from '../components/StoryCard';

export default function StorytellerProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api(`/storytellers/${id}`).then(setData).catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="container page narrow">
        <div className="card center"><h2>{error}</h2><Link to="/stories" className="btn btn-primary">Browse stories</Link></div>
      </div>
    );
  }
  if (!data) return <div className="container page"><p className="muted">Loading…</p></div>;

  const { storyteller: u, stories } = data;
  const videos = stories.filter((s) => s.media_type === 'video');
  const audios = stories.length - videos.length;
  const archive = stories.every((s) => s.source_type === 'footage');

  return (
    <div className="container page">
      <p><Link to="/stories">← All stories</Link></p>
      <div className="profile-head">
        <span className="avatar xl" aria-hidden="true">{u.name.charAt(0).toUpperCase()}</span>
        <div>
          <h1>{u.name}</h1>
          <p className="profile-chips">
            {[u.region, u.language, u.age_group && `Age ${u.age_group}`].filter(Boolean).map((x) => <span key={x}>{x}</span>)}
          </p>
          <p className="muted">
            {[audios > 0 && `${audios} audio`, videos.length > 0 && `${videos.length} video`].filter(Boolean).join(' · ')} {stories.length === 1 ? 'story' : 'stories'}
            {archive && ' · An archive account for open-licensed footage. The filmmakers are credited on each video.'}
          </p>
        </div>
      </div>
      <div className="grid grid-3">{stories.map((s) => <StoryCard key={s.id} story={s} />)}</div>
    </div>
  );
}
