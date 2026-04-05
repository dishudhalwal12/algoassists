import { NavLink } from 'react-router-dom';
import {
  Activity,
  BookOpenText,
  Bot,
  FileCode2,
  GitBranchPlus,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../hooks/useAuth';
import { initials } from '../lib/utils';

const studentLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/errors', label: 'Error Detector', icon: Activity },
  { to: '/github', label: 'GitHub', icon: GitBranchPlus },
  { to: '/docs', label: 'Documentation', icon: BookOpenText },
  { to: '/explain', label: 'Explainer', icon: Bot },
  { to: '/diagram', label: 'Diagram', icon: FileCode2 },
];

export default function Sidebar() {
  const { profile, logout } = useAuth();
  const links = profile?.role === 'Admin'
    ? [...studentLinks, { to: '/admin', label: 'Admin', icon: ShieldCheck }]
    : studentLinks;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-white/70 bg-[rgba(255,255,255,0.72)] px-5 py-6 backdrop-blur-xl lg:flex">
      <Logo />
      <p className="mt-8 text-xs uppercase tracking-[0.22em] text-muted">Workspace</p>
      <nav className="mt-5 flex flex-1 flex-col gap-2">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              [
                'motion-safe-transition flex items-center gap-3 rounded-[16px] border px-3.5 py-3 text-sm font-medium',
                isActive
                  ? 'border-[#f3c7c3] bg-accent-soft text-accent shadow-[0_12px_28px_rgba(232,82,74,0.08)]'
                  : 'border-transparent text-muted hover:border-border hover:bg-white hover:text-ink',
              ].join(' ')
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3">
        <div className="panel-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">
              {initials(profile?.name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{profile?.name || 'Loading...'}</p>
              <p className="truncate text-xs text-muted">{profile?.role || 'Student'}</p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            Premium coding workflows for learning, fixing, documenting, and shipping.
          </p>
        </div>
        <button type="button" onClick={logout} className="btn-secondary w-full justify-center gap-2 py-2.5">
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </aside>
  );
}
