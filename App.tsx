import React, { useEffect } from 'react';
import { AdminShell, NAV_GROUPS, allowedFor } from './components/admin/AdminShell';
import { IconAlert, IconCheck, IconClose, IconInfo } from './components/icons';
import { Button, cx } from './components/ui';
import { navigate, useRoute } from './lib/router';
import { useApp } from './state/AppContext';

import HomePage from './pages/public/HomePage';
import RoomsPage from './pages/public/RoomsPage';
import RoomDetailPage from './pages/public/RoomDetailPage';
import ExperiencesPage from './pages/public/ExperiencesPage';
import { JournalPage, JournalPostPage } from './pages/public/JournalPages';
import StoriesPage from './pages/public/StoriesPage';
import LoginPage from './pages/public/LoginPage';

import DashboardPage from './pages/admin/DashboardPage';
import ReservationsPage from './pages/admin/ReservationsPage';
import RoomsAdminPage from './pages/admin/RoomsAdminPage';
import GuestsPage from './pages/admin/GuestsPage';
import HousekeepingPage from './pages/admin/HousekeepingPage';
import ServicesAdminPage from './pages/admin/ServicesAdminPage';
import ReportsPage from './pages/admin/ReportsPage';
import StaffPage from './pages/admin/StaffPage';
import RotaPage from './pages/admin/RotaPage';
import InventoryPage from './pages/admin/InventoryPage';
import ContentPage from './pages/admin/ContentPage';
import AssistantPage from './pages/admin/AssistantPage';

const ADMIN_PAGES: Record<string, React.FC> = {
  '/admin': DashboardPage,
  '/admin/reservations': ReservationsPage,
  '/admin/rooms': RoomsAdminPage,
  '/admin/guests': GuestsPage,
  '/admin/housekeeping': HousekeepingPage,
  '/admin/services': ServicesAdminPage,
  '/admin/reports': ReportsPage,
  '/admin/staff': StaffPage,
  '/admin/rota': RotaPage,
  '/admin/inventory': InventoryPage,
  '/admin/content': ContentPage,
  '/admin/assistant': AssistantPage,
};

const TITLES: Record<string, string> = { '/': 'Boutique hotel in Addis Ababa', '/rooms': 'Rooms & suites', '/experiences': 'Experiences', '/journal': 'Journal', '/stories': 'Guest stories', '/login': 'Sign in' };

const NotFound: React.FC<{ admin?: boolean }> = ({ admin }) => (
  <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
    <p className="eyebrow">Not found</p>
    <h1 className="mt-3 font-display text-4xl font-medium">This page has checked out.</h1>
    <Button className="mt-6" onClick={() => navigate(admin ? '/admin' : '/')}>{admin ? 'Back to the dashboard' : 'Back to the home page'}</Button>
  </div>
);

const NoAccess: React.FC = () => (
  <div className="mx-auto max-w-md py-20 text-center">
    <p className="eyebrow">Restricted</p>
    <h1 className="mt-3 font-display text-4xl font-medium">Not part of your role</h1>
    <p className="mt-3 text-sm text-charcoal-500">This area is limited to other roles. The server enforces the same rule.</p>
    <Button className="mt-6" onClick={() => navigate('/admin')}>Back to the dashboard</Button>
  </div>
);

const Admin: React.FC<{ path: string }> = ({ path }) => {
  const { user } = useApp();
  useEffect(() => { if (!user) navigate(`/login?next=${encodeURIComponent(path)}`, { replace: true }); }, [user, path]);
  if (!user) return null;
  const Page = ADMIN_PAGES[path];
  const item = NAV_GROUPS.flatMap(g => g.items).find(i => i.to === path);
  return (
    <AdminShell>
      {!Page ? <NotFound admin /> : item && !allowedFor(item, user.role) ? <NoAccess /> : <Page />}
    </AdminShell>
  );
};

const Toasts: React.FC = () => {
  const { toasts, dismiss } = useApp();
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:items-end" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-ivory-200 bg-white px-4 py-3 text-sm text-charcoal-800 shadow-lift animate-fade-up">
          <span className={cx('mt-0.5 shrink-0', t.type === 'success' ? 'text-forest-600' : t.type === 'error' ? 'text-clay-500' : 'text-brass-500')}>
            {t.type === 'success' ? <IconCheck className="h-4 w-4" /> : t.type === 'error' ? <IconAlert className="h-4 w-4" /> : <IconInfo className="h-4 w-4" />}
          </span>
          <p className="flex-1 leading-snug">{t.message}</p>
          <button type="button" onClick={() => dismiss(t.id)} className="text-charcoal-300 hover:text-charcoal-700" aria-label="Dismiss"><IconClose className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
};

const App: React.FC = () => {
  const { path, segments } = useRoute();

  useEffect(() => {
    window.scrollTo(0, 0);
    const title = path.startsWith('/admin') ? 'Management' : TITLES[path] || (segments[0] === 'rooms' ? 'Room' : 'The Elysian');
    document.title = `${title} · The Elysian`;
  }, [path, segments]);

  let page: React.ReactNode;
  if (segments[0] === 'admin') page = <Admin path={path} />;
  else if (path === '/') page = <HomePage />;
  else if (path === '/rooms') page = <RoomsPage />;
  else if (segments[0] === 'rooms' && segments[1]) page = <RoomDetailPage key={segments[1]} id={segments[1]} />;
  else if (path === '/experiences') page = <ExperiencesPage />;
  else if (path === '/journal') page = <JournalPage />;
  else if (segments[0] === 'journal' && segments[1]) page = <JournalPostPage id={segments[1]} />;
  else if (path === '/stories') page = <StoriesPage />;
  else if (path === '/login') page = <LoginPage />;
  else page = <NotFound />;

  return (
    <>
      {page}
      <Toasts />
    </>
  );
};

export default App;
