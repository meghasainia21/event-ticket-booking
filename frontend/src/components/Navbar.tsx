import { LayoutDashboard, LogOut, Menu, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-bold transition ${isActive ? 'bg-signal-tint text-signal' : 'text-ink-soft hover:text-ink'}`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const onLogout = () => {
    logout();
    close();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-paper-line bg-paper/90 backdrop-blur">
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3"
        aria-label="Main"
      >
        <Link
          to="/"
          className="flex items-center gap-2 font-display text-xl font-extrabold"
          onClick={close}
        >
          <span className="rounded-lg bg-signal p-1.5 text-white">
            <Ticket className="h-5 w-5" aria-hidden />
          </span>
          Stubbed
        </Link>

        <button
          className="rounded-lg p-2 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <div
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col gap-1 border-b border-paper-line bg-paper p-4 md:static md:flex md:flex-row md:items-center md:border-0 md:bg-transparent md:p-0`}
        >
          <NavLink to="/" end className={linkClass} onClick={close}>
            Events
          </NavLink>
          {user && (
            <NavLink to="/bookings" className={linkClass} onClick={close}>
              My bookings
            </NavLink>
          )}
          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={linkClass} onClick={close}>
              <span className="inline-flex items-center gap-1.5">
                <LayoutDashboard className="h-4 w-4" aria-hidden />
                Admin
              </span>
            </NavLink>
          )}
          <div className="mt-2 flex items-center gap-2 md:ml-3 md:mt-0">
            {user ? (
              <>
                <span className="px-2 text-sm text-ink-soft">Hi, {user.name.split(' ')[0]}</span>
                <button className="btn-secondary" onClick={onLogout}>
                  <LogOut className="h-4 w-4" aria-hidden />
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary" onClick={close}>
                  Log in
                </Link>
                <Link to="/register" className="btn-primary" onClick={close}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
