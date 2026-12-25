// Public website header, footer and the portfolio ribbon.
import React, { useState } from 'react';
import { api } from '../../lib/api';
import { href, navigate, useRoute } from '../../lib/router';
import { useApp } from '../../state/AppContext';
import { IconArrowRight, IconClose, IconMail, IconMapPin, IconMenu, IconPhone } from '../icons';
import { Button, cx } from '../ui';

export const Wordmark: React.FC<{ light?: boolean; className?: string }> = ({ light, className }) => (
  <a href={href('/')} className={cx('group inline-flex items-baseline gap-2', className)} aria-label="The Elysian, home">
    <span className={cx('font-display text-[26px] font-semibold leading-none tracking-tight', light ? 'text-ivory-50' : 'text-forest-900')}>The Elysian</span>
    <span className={cx('hidden text-[10px] font-semibold uppercase tracking-eyebrow sm:inline', light ? 'text-brass-300' : 'text-brass-600')}>Addis Ababa</span>
  </a>
);

const NAV = [
  { to: '/rooms', label: 'Rooms & Suites' },
  { to: '/experiences', label: 'Experiences' },
  { to: '/journal', label: 'Journal' },
  { to: '/stories', label: 'Guest Stories' },
];

export const DemoRibbon: React.FC = () => {
  const { user } = useApp();
  return (
    <div className="bg-forest-900 text-ivory-100">
      <div className="mx-auto flex h-[34px] max-w-7xl items-center justify-between gap-3 px-5 text-xs sm:px-8">
        <p className="truncate"><span className="mr-2 font-semibold text-brass-300">Portfolio demo</span><span className="hidden text-ivory-200/80 sm:inline">A boutique hotel website with its complete management system behind it.</span></p>
        <a href={href(user ? '/admin' : '/login')} className="inline-flex shrink-0 items-center gap-1.5 font-medium text-ivory-50 hover:text-brass-300">
          {user ? 'Open the dashboard' : 'Explore the management suite'} <IconArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};

export const SiteHeader: React.FC<{ overlay?: boolean }> = ({ overlay }) => {
  const { path } = useRoute();
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const light = overlay && !open;

  return (
    <header className={cx('z-30 w-full', overlay ? 'absolute inset-x-0 top-[34px]' : 'sticky top-0 border-b border-ivory-200 bg-ivory-50/90 backdrop-blur')}>
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Wordmark light={light} />
        <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
          {NAV.map(item => (
            <a key={item.to} href={href(item.to)}
              className={cx('text-[13px] font-medium tracking-wide transition',
                light ? 'text-ivory-100 hover:text-white' : 'text-charcoal-600 hover:text-charcoal-900',
                path.startsWith(item.to) && (light ? 'text-white' : 'text-forest-800'))}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <a href={href(user ? '/admin' : '/login')} className={cx('text-[13px] font-medium', light ? 'text-ivory-100 hover:text-white' : 'text-charcoal-600 hover:text-charcoal-900')}>
            {user ? 'Dashboard' : 'Staff sign in'}
          </a>
          <Button variant={light ? 'brass' : 'primary'} onClick={() => navigate('/rooms')}>Book a stay</Button>
        </div>
        <button type="button" className={cx('rounded-lg p-2 lg:hidden', light ? 'text-ivory-50' : 'text-charcoal-800')} onClick={() => setOpen(o => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <IconClose className="h-6 w-6" /> : <IconMenu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-ivory-200 bg-ivory-50 px-5 pb-6 pt-2 shadow-soft lg:hidden">
          {NAV.map(item => (
            <a key={item.to} href={href(item.to)} onClick={() => setOpen(false)} className="block border-b border-ivory-200 py-3.5 font-display text-xl text-charcoal-800">{item.label}</a>
          ))}
          <div className="mt-5 flex gap-3">
            <Button className="flex-1" onClick={() => { setOpen(false); navigate('/rooms'); }}>Book a stay</Button>
            <Button className="flex-1" variant="secondary" onClick={() => { setOpen(false); navigate(user ? '/admin' : '/login'); }}>{user ? 'Dashboard' : 'Staff sign in'}</Button>
          </div>
        </div>
      )}
    </header>
  );
};

export const SiteFooter: React.FC = () => {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ status: 'idle' | 'busy' | 'done' | 'error'; message?: string }>({ status: 'idle' });

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ status: 'busy' });
    try {
      const res = await api.post<{ message: string }>('/subscribe', { email });
      setState({ status: 'done', message: res.message });
      setEmail('');
    } catch (err) {
      setState({ status: 'error', message: (err as Error).message });
    }
  };

  return (
    <footer className="mt-24 bg-forest-900 text-ivory-200">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <Wordmark light />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ivory-200/70">Twelve rooms and suites above the city, a rooftop table, a marble hammam and a team that remembers how you take your coffee.</p>
          <ul className="mt-6 space-y-2.5 text-sm text-ivory-200/80">
            <li className="flex items-center gap-2.5"><IconMapPin className="h-4 w-4 text-brass-400" /> Bole Road, Addis Ababa</li>
            <li className="flex items-center gap-2.5"><IconPhone className="h-4 w-4 text-brass-400" /> +251 11 000 0000</li>
            <li className="flex items-center gap-2.5"><IconMail className="h-4 w-4 text-brass-400" /> stay@elysian.example</li>
          </ul>
        </div>
        <div className="md:col-span-3">
          <p className="eyebrow text-brass-300">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {NAV.map(item => <li key={item.to}><a className="text-ivory-200/80 hover:text-white" href={href(item.to)}>{item.label}</a></li>)}
            <li><a className="text-ivory-200/80 hover:text-white" href={href('/login')}>Management suite</a></li>
          </ul>
        </div>
        <div className="md:col-span-4">
          <p className="eyebrow text-brass-300">Letters from the Elysian</p>
          <p className="mt-4 text-sm text-ivory-200/70">Seasonal menus and quiet weekend offers, a few times a year.</p>
          <form onSubmit={subscribe} className="mt-4 flex gap-2">
            <label htmlFor="footer-email" className="sr-only">Email address</label>
            <input id="footer-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Your email"
              className="h-10 min-w-0 flex-1 rounded-lg border border-forest-700 bg-forest-800 px-3.5 text-sm text-ivory-50 placeholder:text-ivory-200/40 focus:border-brass-400 focus:outline-none" />
            <Button type="submit" variant="brass" loading={state.status === 'busy'}>Subscribe</Button>
          </form>
          {state.message && <p role="status" className={cx('mt-2 text-xs', state.status === 'error' ? 'text-clay-100' : 'text-brass-300')}>{state.message}</p>}
        </div>
      </div>
      <div className="border-t border-forest-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs text-ivory-200/50 sm:flex-row sm:justify-between sm:px-8">
          <span>© {new Date().getFullYear()} The Elysian. A portfolio project; the hotel is fictional.</span>
          <span>Photography: Unsplash</span>
        </div>
      </div>
    </footer>
  );
};

export const PublicLayout: React.FC<{ children: React.ReactNode; overlayHeader?: boolean }> = ({ children, overlayHeader }) => (
  <div className="relative min-h-screen">
    <DemoRibbon />
    <SiteHeader overlay={overlayHeader} />
    <main>{children}</main>
    <SiteFooter />
  </div>
);
