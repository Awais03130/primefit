import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity, Apple, BadgeCheck, CalendarCheck, ClipboardList, Dumbbell, FileText, Gauge, Home, LayoutGrid, LogOut, Menu,
  MessageCircle, Notebook, Plus, QrCode, ScanLine, Send, ShieldAlert, TrendingUp, User, Users, Wallet, X,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';
import { useAuth } from '../lib/auth.jsx';
import { loadChatwootWidget } from '../lib/chatwoot.js';
import { Avatar } from './ui.jsx';

/* The mark: a forward-leaning P with a yellow dot, like a plate on the bar. */
export function BrandMark({ className = 'h-9 w-9', inverse = false }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill={inverse ? '#FFFFFF' : '#2238FF'} />
      <g transform="translate(6 0) skewX(-10)">
        <path d="M18 14h17.5a12.5 12.5 0 0 1 0 25H27v11h-9z" fill={inverse ? '#2238FF' : '#FFFFFF'} />
        <path d="M27 22.5h7.6a4 4 0 0 1 0 8H27z" fill={inverse ? '#FFFFFF' : '#2238FF'} />
      </g>
      <circle cx="45" cy="47" r="4" fill="#FFD84D" />
    </svg>
  );
}

export function Wordmark({ className = 'text-[24px]', tone = 'text-ink' }) {
  return <span className={`font-display font-extrabold tracking-[-0.04em] ${tone} ${className}`}>MyPrimeFit</span>;
}

const NAV = {
  member: [
    { to: '/app', label: 'Home', icon: Home, end: true },
    { to: '/app/workout', label: 'Workout', icon: Dumbbell },
    { to: '/app/log', label: 'Log meal', icon: Plus },
    { to: '/app/progress', label: 'Progress', icon: TrendingUp },
    { to: '/app/diet', label: 'Diet plan', icon: Apple },
    { to: '/app/attendance', label: 'Check-in', icon: QrCode },
    { to: '/app/chat', label: 'Food assistant', icon: MessageCircle },
    { to: '/app/meals', label: 'Meal history', icon: Notebook },
    { to: '/app/files', label: 'Files', icon: FileText },
    { to: '/app/profile', label: 'Profile and goals', icon: User },
  ],
  coach: [
    { to: '/staff', label: 'Today', icon: Gauge, end: true },
    { to: '/staff/members', label: 'Members', icon: Users },
    { to: '/staff/approvals', label: 'Approvals', icon: BadgeCheck },
    { to: '/staff/risk', label: 'At risk', icon: ShieldAlert },
    { to: '/staff/outreach', label: 'Check-in messages', icon: Send },
    { to: '/staff/check-in', label: 'Front desk', icon: ScanLine },
  ],
  owner: [
    { to: '/owner', label: 'Overview', icon: Activity, end: true },
    { to: '/staff/check-in', label: 'Front desk', icon: ScanLine },
    { to: '/staff/members', label: 'Members', icon: Users },
    { to: '/staff/approvals', label: 'Approvals', icon: BadgeCheck },
    { to: '/staff/risk', label: 'At risk', icon: ShieldAlert },
    { to: '/staff/outreach', label: 'Check-in messages', icon: Send },
    { to: '/owner/users', label: 'People', icon: ClipboardList },
    { to: '/owner/memberships', label: 'Memberships', icon: Wallet },
    { to: '/owner/plans', label: 'Membership plans', icon: LayoutGrid },
    { to: '/owner/foods', label: 'Food list', icon: Apple },
    { to: '/owner/attendance', label: 'Attendance', icon: CalendarCheck },
  ],
};

// Bottom tabs on phones. The member's middle tab is the big "log a meal" button.
const TABS = {
  member: ['/app', '/app/workout', '/app/log', '/app/progress'],
  coach: ['/staff', '/staff/members', '/staff/approvals', '/staff/risk'],
  owner: ['/owner', '/staff/check-in', '/staff/members', '/staff/approvals'],
};
const TAB_LABEL = { '/app/log': 'Log' };

const ROLE_LABEL = { member: 'Member', coach: 'Coach', owner: 'Owner' };

function RailItem({ item, onClick }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClick}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-semibold transition-colors ${isActive ? 'bg-brand text-white' : 'text-ink-3 hover:bg-brand-soft hover:text-brand'}`
      }
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  );
}

function TabItem({ item, label }) {
  const Icon = item.icon;
  const isLog = item.to === '/app/log';
  if (isLog) {
    return (
      <NavLink to={item.to} className="flex flex-1 flex-col items-center justify-end" aria-label="Log a meal">
        <span className="-mt-4 flex h-12 w-14 items-center justify-center rounded-[16px] bg-brand text-white shadow-[0_10px_20px_-10px_rgba(34,56,255,0.9)]">
          <Plus className="h-7 w-7" strokeWidth={2.6} />
        </span>
        <span className="mt-1 pb-1 text-[11px] font-semibold text-brand">{label}</span>
      </NavLink>
    );
  }
  return (
    <NavLink to={item.to} end={item.end} className="flex flex-1 flex-col items-center gap-0.5 pb-1 pt-2">
      {({ isActive }) => (
        <>
          <span className={`flex h-8 w-12 items-center justify-center transition-colors ${isActive ? 'text-ink' : 'text-steel-2'}`}>
            <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
          </span>
          <span className={`text-[11px] ${isActive ? 'font-bold text-ink' : 'font-medium text-steel'}`}>{label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const items = NAV[user.role] || [];
  const tabs = (TABS[user.role] || []).map((to) => items.find((i) => i.to === to)).filter(Boolean);
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (user.role === 'member') loadChatwootWidget(user);
  }, [user]);
  const home = items[0]?.to || '/';
  const profileLink = user.role === 'member' ? '/app/profile' : home;

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop rail */}
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-[256px] shrink-0 flex-col border-r border-rule bg-paper px-4 py-6 lg:flex">
        <Link to={home} className="mb-8 flex items-center gap-2.5 px-2">
          <BrandMark />
          <Wordmark className="text-[26px]" />
        </Link>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Main">
          {items.map((it) => (
            <RailItem key={it.to} item={it} />
          ))}
        </nav>
        <div className="mt-4 flex items-center gap-3 rounded-[18px] bg-chalk px-3 py-3">
          <Avatar name={user.name} size="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="text-[12px] text-steel">
              {ROLE_LABEL[user.role]}
              {user.memberCode ? ` · ${user.memberCode}` : ''}
            </p>
          </div>
          <ThemeToggle />
          <button type="button" onClick={logout} className="rounded-full p-2 text-steel hover:bg-brand-soft hover:text-brand" aria-label="Sign out" title="Sign out">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-rule/70 bg-paper/90 px-4 py-3 backdrop-blur-md lg:hidden">
        <Link to={home} className="flex items-center gap-2">
          <BrandMark className="h-8 w-8" />
          <Wordmark className="text-[22px]" />
        </Link>
        <div className="flex items-center gap-1.5">
          <ThemeToggle className="rounded-full p-2.5 text-ink hover:bg-chalk" />
          <button type="button" onClick={() => setOpen(true)} className="rounded-full p-2.5 text-ink hover:bg-chalk" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <Link to={profileLink} className="rounded-full">
            <span className="sr-only">Your profile</span>
            <Avatar name={user.name} size="h-9 w-9" />
          </Link>
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-4 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
        <div className="mx-auto max-w-[1200px]">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-end border-t border-rule bg-paper px-1 pb-[max(env(safe-area-inset-bottom),6px)] lg:hidden" aria-label="Quick">
        {tabs.map((it) => (
          <TabItem key={it.to} item={it} label={TAB_LABEL[it.to] || it.label} />
        ))}
        <button type="button" onClick={() => setOpen(true)} className="flex flex-1 flex-col items-center gap-0.5 pb-1 pt-2 text-steel">
          <span className="flex h-8 w-12 items-center justify-center text-steel-2">
            <LayoutGrid className="h-[22px] w-[22px]" />
          </span>
          <span className="text-[11px] font-medium">More</span>
        </button>
      </nav>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 bg-black/55 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-y-0 right-0 flex w-[84%] max-w-[330px] flex-col rounded-l-[28px] bg-paper px-4 py-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={user.name} size="h-11 w-11" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold">{user.name}</p>
                  <p className="text-[12px] text-steel">
                    {ROLE_LABEL[user.role]}
                    {user.memberCode ? ` · ${user.memberCode}` : ''}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-chalk p-2 text-ink" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="All pages">
              {items.map((it) => (
                <RailItem key={it.to} item={it} onClick={() => setOpen(false)} />
              ))}
            </nav>
            <ThemeToggle withLabel className="mt-3 flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-semibold text-steel hover:bg-chalk" />
            <button type="button" onClick={logout} className="flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-semibold text-steel hover:bg-chalk">
              <LogOut className="h-[18px] w-[18px]" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
