import { NavLink, Outlet } from 'react-router';
import { LogOut, type LucideIcon } from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../lib/auth';

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

export default function AppShell({ nav }: { nav: NavItem[] }) {
  const { user, logout } = useAuth();
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-md px-3 py-2 text-[15px] transition-colors ${
      isActive ? 'bg-pine-tint text-pine font-medium' : 'text-ink-soft hover:text-ink hover:bg-white'
    }`;

  return (
    <div className="min-h-dvh md:flex">
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-mist px-4 py-6 sticky top-0 h-dvh">
        <Logo className="px-3" />
        <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={link}>
              <Icon className="size-[18px]" aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t border-mist pt-4 px-3">
          <p className="truncate text-sm text-ink" title={user?.email}>{user?.full_name || user?.email}</p>
          <button onClick={logout} className="mt-2 inline-flex items-center gap-2 text-sm text-ink-soft hover:text-ink">
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        <header className="md:hidden flex items-center justify-between border-b border-mist px-4 h-14">
          <Logo />
          <button onClick={logout} className="text-sm text-ink-soft" aria-label="Sign out"><LogOut className="size-5" /></button>
        </header>
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="md:hidden fixed inset-x-0 bottom-0 z-30 grid border-t border-mist bg-paper/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
        style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}
      >
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to} to={to} end={end}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-pine font-medium' : 'text-ink-soft'}`}
          >
            <Icon className="size-5" aria-hidden /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
