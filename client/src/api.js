const TOKEN_KEY = 'voh_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

// Backend address. Empty in local dev (Vite proxies /api); set VITE_API_URL when the API is on another host.
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

// Player URL for a story. Unpublished media needs the login token in the URL
// (<audio>/<video> cannot send headers); published media stays tokenless/public.
export function mediaSrc(story) {
  if (!story) return undefined;
  const url = `${API_BASE}${story.media_url}`;
  const token = getToken();
  if (story.status === 'approved' || !token) return url;
  return `${url}?token=${encodeURIComponent(token)}`;
}

// Full URL for a backend path such as a video thumbnail
export const assetUrl = (p) => (p ? `${API_BASE}${p}` : undefined);

export async function api(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers,
      body: formData || (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new Error('Cannot reach the server. Please check that it is running.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
