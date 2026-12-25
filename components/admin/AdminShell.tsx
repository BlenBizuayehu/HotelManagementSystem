import React, { useEffect, useState } from 'react';
import { href, navigate, useRoute } from '../../lib/router';
import type { Role } from '../../lib/types';
import { useApp } from '../../state/AppContext';
import {
  IconBed, IconBox, IconBriefcase, IconBroom, IconCalendar, IconChart, IconChat, IconClock, IconClose,
  IconDashboard, IconFeather, IconLogout, IconMenu, IconRefresh, IconSparkle, IconUsers,
} from '../icons';
import { Avatar, Button, ConfirmDialog, cx } from '../ui';

export interface NavItem { to: string; label: string; icon: React.FC<React.SVGProps<SVGSVGElement>>; roles?: Role[] }

export const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  { title: 'Today', items: [{ to: '/admin', label: 'Dashboard', icon: IconDashboard }] },
  {
    title: 'Front office',
    items: [
      { to: '/admin/reservations', label: 'Reservations', icon: IconCalendar },
      { to: '/admin/rooms', label: 'Rooms', icon: IconBed },
      { to: '/admin/guests', label: 'Guests', icon: IconUsers },
      { to: '/admin/housekeeping', label: 'Housekeeping', icon: IconBroom },
      { to: '/admin/services', label: 'Services & spa', icon: IconSparkle },
    ],
  },
  {
    title: 'Back office',
    items: [
      { to: '/admin/reports', label: 'Reports', icon: IconChart, roles: ['Admin', 'Manager'] },
      { to: '/admin/staff', label: 'Staff', icon: IconBriefcase, roles: ['Admin'] },
      { to: '/admin/rota', label: 'Shifts & rota', icon: IconClock },
      { to: '/admin/inventory', label: 'Inventory', icon: IconBox, roles: ['Admin'] },
      { to: '/admin/content', label: 'Website content', icon: IconFeather, roles: ['Admin', 'Manager'] },
    ],
  },
  { title: 'Assist', items: [{ to: '/admin/assistant', label: 'AI assistant', icon: IconChat }] },
];

export const allowedFor = (item: NavItem, role?: Role) => !item.roles || (role ? item.roles.includes(role) : false);

const isActive = (path: string, to: string) => (to === '/admin' ? path === '/admin' : path === to || path.startsWith(`${to}/`));

const Sidebar: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { path } = useRoute();
  const { user } = useApp();
  return (
    <div className="flex h-full flex-col bg-forest-900 text-ivory-100">
      <a href={href('/admin')} onClick={onNavigate} className="flex h-16 items-center gap-2 px-6">
        <span className="font-display text-2xl font-semibold text-ivory-50">The Elysian</span>
      </a>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Management">
        {NAV_GROUPS.map(group => {
          const items = group.items.filter(i => allowedFor(i, user?.role));
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-eyebrow text-forest-300">{group.title}</p>
              <ul className="space-y-0.5">
                {items.map(item => {
                  const active = isActive(path, item.to);
                  return (
                    <li key={item.to}>
                      <a href={href(item.to)} onClick={onNavigate} aria-current={active ? 'page' : undefined}
                        className={cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition',
                          active ? 'bg-forest-700/80 text-white' : 'text-ivory-200/75 hover:bg-forest-800 hover:text-white')}>
                        <item.icon className={cx('h-[18px] w-[18px]', active ? 'text-brass-300' : 'text-forest-300')} />
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-forest-800 p-4">
        <a href={href('/')} className="block rounded-lg px-3 py-2 text-xs text-ivory-200/60 hover:bg-forest-800 hover:text-white">View the guest website →</a>
      </div>
    </div>
  );
};

const DemoBanner: React.FC = () => {
  const { demo, startFreshDemo, notify } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!demo) return null;
  const restart = async () => {
    setBusy(true);
    try { await startFreshDemo(); notify('A fresh demo workspace is ready.', 'success'); navigate('/admin'); window.location.reload(); }
    catch (err) { notify((err as Error).message, 'error'); }
    finally { setBusy(false); setConfirm(false); }
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-brass-100 bg-brass-50 px-4 py-2 text-xs text-charcoal-700 sm:px-8">
        <p><span className="font-semibold text-brass-700">Private demo workspace.</span> Sample records are protected; what you create or change is visible only to you and expires after {demo.expiresInHours} hours.</p>
        <button type="button" onClick={() => setConfirm(true)} className="inline-flex items-center gap-1.5 font-medium text-forest-700 hover:underline"><IconRefresh className="h-3.5 w-3.5" />Start fresh</button>
      </div>
      <ConfirmDialog open={confirm} title="Start a fresh workspace?" busy={busy} onCancel={() => setConfirm(false)} onConfirm={restart} confirmLabel="Start fresh"
        message="You will get a new private workspace with today's starter bookings. Everything you created in this one is left behind and expires on its own." />
    </>
  );
};

export const AdminShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useApp();
  const { path } = useRoute();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);

  return (
    <div className="flex min-h-screen bg-ivory-50">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><Sidebar /></aside>
      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-charcoal-900/40" onClick={() => setOpen(false)} />
          <div className="relative h-full w-72 animate-fade-up">
            <Sidebar onNavigate={() => setOpen(false)} />
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-ivory-100" aria-label="Close menu"><IconClose /></button>
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 border-b border-ivory-200 bg-ivory-50/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-8">
            <button type="button" className="rounded-lg p-2 text-charcoal-700 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><IconMenu /></button>
            <p className="hidden text-sm text-charcoal-400 sm:block">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-charcoal-800">{user?.displayName}</p>
                <p className="text-xs text-charcoal-400">{user?.role}{user?.isDemo ? ' · demo' : ''}</p>
              </div>
              <Avatar name={user?.displayName || '?'} />
              <Button variant="ghost" size="sm" onClick={async () => { await logout(); navigate('/login'); }} icon={<IconLogout className="h-4 w-4" />}><span className="hidden sm:inline">Sign out</span></Button>
            </div>
          </div>
          <DemoBanner />
        </header>
        <main className="flex-1 px-4 py-8 sm:px-8 lg:py-10">
          <div className="mx-auto max-w-7xl animate-fade-up">{children}</div>
        </main>
      </div>
    </div>
  );
};
