import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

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
            <span className="brand-mark">🎙️</span>
            <span>Voices of Heritage</span>
          </Link>
          <button className="menu-btn" aria-label="Toggle menu" onClick={() => setOpen(!open)}>
            {open ? '✕' : '☰'}
          </button>
          <nav className={`nav ${open ? 'open' : ''}`}>
            <NavLink to="/" end onClick={close}>Home</NavLink>
            <NavLink to="/stories" onClick={close}>Stories</NavLink>
            <NavLink to="/about" onClick={close}>About &amp; Guidelines</NavLink>
            {user?.role === 'contributor' && <NavLink to="/dashboard" onClick={close}>My Stories</NavLink>}
            {user?.role === 'contributor' && <NavLink to="/upload" onClick={close}>Share a Story</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin" onClick={close}>Admin</NavLink>}
            {user ? (
              <>
                <span className="nav-user">👤 {user.name} <small>({user.role})</small></span>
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
        <div className="container">
          <p><strong>Voices of Heritage</strong> – preserving the stories our elders carry.</p>
          <p className="muted">Every story is shared with the consent of the narrator.</p>
        </div>
      </footer>
    </>
  );
}
