import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import StoryCard, { SOURCES } from '../components/StoryCard';

const SOURCE_CHIPS = [['', 'All videos'], ['footage', 'Open footage'], ['ai', 'AI-generated'], ['interview', 'Storyteller recordings']];

export default function Watch() {
  const [params, setParams] = useSearchParams();
  const [cats, setCats] = useState({ region: [], language: [], theme: [] });
  const [data, setData] = useState({ stories: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState(params.get('q') || '');

  const get = (k) => params.get(k) || '';
  const page = parseInt(get('page')) || 1;

  useEffect(() => { api('/categories').then(setCats).catch(() => {}); }, []);

  useEffect(() => {
    setLoading(true);
    const q = new URLSearchParams(params);
    q.set('type', 'video');
    api(`/stories?${q.toString()}`)
      .then((d) => { setData(d); setError(''); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };
  const hasFilters = ['q', 'region', 'theme', 'source', 'language'].some(get);
  const clear = () => { setText(''); setParams({}); };

  const select = (key, label, list) => (
    <div>
      <label htmlFor={key}>{label}</label>
      <select id={key} value={get(key)} onChange={(e) => update({ [key]: e.target.value })}>
        <option value="">All</option>
        {list.map((c) => <option key={c.id || c}>{c.name || c}</option>)}
      </select>
    </div>
  );

  return (
    <div className="container page">
      <h1>Watch stories</h1>
      <p className="muted">Videos about Indian traditions, folk art, festivals, crafts, food and cultural memories. Every video says where it comes from.</p>

      <div className="format-chips" role="group" aria-label="Where the video comes from">
        {SOURCE_CHIPS.map(([v, l]) => (
          <button key={v} type="button" className={`fchip ${get('source') === v ? 'on' : ''}`} onClick={() => update({ source: v })}>{l}</button>
        ))}
      </div>

      <form className="card filters" onSubmit={(e) => { e.preventDefault(); update({ q: text.trim() }); }}>
        <div className="search-row">
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search videos by title, place or tag…" aria-label="Search videos" />
          <button className="btn btn-primary">Search</button>
        </div>
        <div className="filter-grid">
          {select('region', 'Region', cats.region)}
          {select('theme', 'Category', cats.theme)}
          {select('language', 'Language', cats.language)}
          <div>
            <label htmlFor="sort">Sort by</label>
            <select id="sort" value={get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value })}>
              <option value="newest">Newest</option>
              <option value="popular">Most watched</option>
              <option value="rating">Top rated</option>
            </select>
          </div>
        </div>
        {hasFilters && <button type="button" className="btn btn-outline btn-sm" onClick={clear}>Clear filters</button>}
      </form>

      {error && <div className="alert alert-error">{error}</div>}
      {loading ? (
        <p className="muted">Loading videos…</p>
      ) : data.stories.length === 0 ? (
        <div className="card center">
          <h3>No videos found</h3>
          <p className="muted">{hasFilters ? 'Try a different search or clear the filters.' : 'No videos have been published yet.'}</p>
        </div>
      ) : (
        <>
          <p className="muted">{data.total} {data.total === 1 ? 'video' : 'videos'} found</p>
          <div className="grid grid-3">{data.stories.map((s) => <StoryCard key={s.id} story={s} />)}</div>
          {data.pages > 1 && (
            <div className="pager">
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>← Previous</button>
              <span>Page {page} of {data.pages}</span>
              <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => update({ page: String(page + 1) })}>Next →</button>
            </div>
          )}
        </>
      )}

      <div className="card source-legend">
        <h3>How to read the labels</h3>
        <dl>
          {Object.values(SOURCES).map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.note}</dd></div>)}
        </dl>
      </div>
    </div>
  );
}
