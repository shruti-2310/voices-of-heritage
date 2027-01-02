import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { mediaSrc } from '../api';
import Waveform from './Waveform';

// Small player in the home hero: plays the newest audio story right there,
// or opens the story page for a video.
export default function NowPlaying({ story }) {
  const audio = useRef(null);
  const [on, setOn] = useState(false);
  const [progress, setProgress] = useState(0);
  if (!story) return null;
  const video = story.media_type === 'video';

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) { a.play(); setOn(true); } else { a.pause(); setOn(false); }
  };

  return (
    <div className="now">
      {video
        ? <Link to={`/stories/${story.id}`} className="now-btn" aria-label={`Watch ${story.title}`} />
        : <button type="button" className={`now-btn ${on ? 'on' : ''}`} onClick={toggle} aria-label={on ? 'Pause' : `Play ${story.title}`} />}
      <div className="now-info">
        <small>{video ? 'Newest video story' : 'Newest voice · tap to listen'}</small>
        <b>{story.title}</b>
        {video ? <span>{story.narrator_name} · {story.region}</span> : <Waveform seed={story.id} bars={40} progress={progress} />}
      </div>
      {!video && (
        <audio
          ref={audio} src={mediaSrc(story)} preload="none"
          onTimeUpdate={(e) => setProgress(e.target.duration ? e.target.currentTime / e.target.duration : 0)}
          onEnded={() => { setOn(false); setProgress(0); }}
        />
      )}
    </div>
  );
}
