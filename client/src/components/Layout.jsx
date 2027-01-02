import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useTheme } from '../ThemeContext';

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'}>
      {dark ? (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const close = () => setOpen(false);

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" onClick={close}>
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="100%" height="100%">
                <rect x="24" y="10" width="16" height="28" rx="8" fill="currentColor" />
                <path d="M17 30c0 8 6 14 15 14s15-6 15-14M32 44v9M24 53h16" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
              </svg>
            </span>
            <span>Voices of Heritage</span>
          </Link>
          <button className="menu-btn" aria-label="Toggle menu" onClick={() => setOpen(!open)}>
            {open ? '✕' : '☰'}
          </button>
          <nav className={`nav ${open ? 'open' : ''}`}>
            <NavLink to="/" end onClick={close}>Home</NavLink>
            <NavLink to="/stories" onClick={close}>Stories</NavLink>
            <NavLink to="/watch" onClick={close}>Watch</NavLink>
            <NavLink to="/about" onClick={close}>About &amp; Guidelines</NavLink>
            {user?.role === 'contributor' && <NavLink to="/dashboard" onClick={close}>My Stories</NavLink>}
            {user?.role === 'contributor' && <NavLink to="/upload" onClick={close}>Share a Story</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin" onClick={close}>Admin</NavLink>}
            <ThemeToggle />
            {user ? (
              <>
                <span className="nav-user">
                  <span className="avatar" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span>
                  {user.name} <small>({user.role})</small>
                </span>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => { logout(); close(); nav('/'); }}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" onClick={close}>Login</NavLink>
                <Link to="/register" className="btn btn-primary btn-sm" onClick={close}>Join Us</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <p className="footer-brand">Voices of Heritage</p>
            <p>Preserving the stories our elders carry.</p>
            <p className="muted">Every story is shared with the consent of the narrator.</p>
          </div>
          <p className="muted">
            <Link to="/stories">Stories</Link> · <Link to="/watch">Watch</Link> · <Link to="/about">About &amp; Guidelines</Link> · <Link to="/register">Join us</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
