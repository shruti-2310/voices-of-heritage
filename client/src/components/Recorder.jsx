import { useEffect, useRef, useState } from 'react';

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// Records audio or video in the browser and hands back a File via onRecorded.
export default function Recorder({ onRecorded }) {
  const [kind, setKind] = useState('audio');
  const [state, setState] = useState('idle'); // idle | recording | done
  const [secs, setSecs] = useState(0);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');

  const streamRef = useRef(null);
  const recRef = useRef(null);
  const chunks = useRef([]);
  const timer = useRef(null);
  const liveRef = useRef(null);

  const stopTracks = () => streamRef.current?.getTracks().forEach((t) => t.stop());
  useEffect(() => () => { stopTracks(); clearInterval(timer.current); }, []);

  // Attach the live camera stream once the <video> element is on screen
  useEffect(() => {
    if (state === 'recording' && kind === 'video' && liveRef.current) {
      liveRef.current.srcObject = streamRef.current;
      liveRef.current.play().catch(() => {});
    }
  }, [state, kind]);

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is not supported in this browser. Please upload a file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        const type = rec.mimeType || (kind === 'video' ? 'video/webm' : 'audio/webm');
        const blob = new Blob(chunks.current, { type });
        const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], `recording-${Date.now()}.${ext}`, { type });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(blob));
        onRecorded(file, kind);
        stopTracks();
        setState('done');
      };
      recRef.current = rec;
      rec.start();
      setSecs(0);
      timer.current = setInterval(() => setSecs((s) => s + 1), 1000);
      setState('recording');
    } catch {
      setError('Could not access the microphone/camera. Please allow permission in your browser.');
    }
  };

  const stop = () => {
    clearInterval(timer.current);
    recRef.current?.stop();
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setState('idle');
    setSecs(0);
    onRecorded(null, kind);
  };

  return (
    <div className="recorder">
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {state === 'idle' && (
        <>
          <div className="seg">
            <button type="button" className={kind === 'audio' ? 'on' : ''} onClick={() => setKind('audio')}>🎙️ Audio only</button>
            <button type="button" className={kind === 'video' ? 'on' : ''} onClick={() => setKind('video')}>🎥 Video</button>
          </div>
          <button type="button" className="btn btn-primary btn-lg rec-btn" onClick={start}>● Start recording</button>
        </>
      )}

      {kind === 'video' && state === 'recording' && <video ref={liveRef} className="media-box" muted playsInline />}

      {state === 'recording' && (
        <div className="rec-live">
          <span className="rec-dot" /> Recording… <strong>{fmt(secs)}</strong>
          <button type="button" className="btn btn-outline btn-lg" onClick={stop}>■ Stop</button>
        </div>
      )}

      {state === 'done' && (
        <>
          <p className="alert alert-ok">Recording ready ({fmt(secs)}). Play it back to check.</p>
          {kind === 'video'
            ? <video src={previewUrl} controls className="media-box" />
            : <audio src={previewUrl} controls style={{ width: '100%' }} />}
          <button type="button" className="btn btn-outline" onClick={reset}>Record again</button>
        </>
      )}
    </div>
  );
}
