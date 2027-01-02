import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import StoryCard from '../components/StoryCard';

export default function Browse() {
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
    api(`/stories?${params.toString()}`)
      .then((d) => { setData(d); setError(''); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  const clear = () => { setText(''); setParams({}); };
  const hasFilters = ['q', 'region', 'language', 'theme', 'type', 'tag'].some(get);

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
      <h1>Story archive</h1>
      <p className="muted">Listen to and watch voices from different regions, languages and generations.</p>
      <div className="format-chips" role="group" aria-label="Format">
        {[['', 'All stories'], ['audio', 'Audio'], ['video', 'Video']].map(([v, l]) => (
          <button key={v} type="button" className={`fchip ${get('type') === v ? 'on' : ''}`} onClick={() => update({ type: v })}>{l}</button>
        ))}
      </div>

      <form className="card filters" onSubmit={(e) => { e.preventDefault(); update({ q: text.trim() }); }}>
        <div className="search-row">
          <input
            type="search" value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Search by title, narrator, place or tag…" aria-label="Search stories"
          />
          <button className="btn btn-primary">Search</button>
        </div>
        <div className="filter-grid">
          {select('region', 'Region', cats.region)}
          {select('language', 'Language', cats.language)}
          {select('theme', 'Theme', cats.theme)}
          {select('type', 'Format', ['audio', 'video'])}
          <div>
            <label htmlFor="sort">Sort by</label>
            <select id="sort" value={get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value })}>
              <option value="newest">Newest</option>
              <option value="popular">Most popular</option>
              <option value="rating">Top rated</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
        </div>
        {get('tag') && <p>Tag: <strong>#{get('tag')}</strong></p>}
        {hasFilters && <button type="button" className="btn btn-outline btn-sm" onClick={clear}>Clear filters</button>}
      </form>

      {error && <div className="alert alert-error">{error}</div>}
      {loading ? (
        <p className="muted">Loading stories…</p>
      ) : data.stories.length === 0 ? (
        <div className="card center">
          
          <h3>No stories found</h3>
          <p className="muted">{hasFilters ? 'Try a different search or clear the filters.' : 'No stories have been published yet.'}</p>
        </div>
      ) : (
        <>
          <p className="muted">{data.total} {data.total === 1 ? 'story' : 'stories'} found</p>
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
    </div>
  );
}
