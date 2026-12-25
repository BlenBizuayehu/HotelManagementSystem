import React, { useState } from 'react';
import { IconArrowLeft, IconArrowRight, IconCheck } from '../../components/icons';
import { Wordmark } from '../../components/site/SiteChrome';
import { Button, Field, Input, Notice } from '../../components/ui';
import { href, navigate, useRoute } from '../../lib/router';
import { useApp } from '../../state/AppContext';

const IMAGE = 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?q=80&w=1800&auto=format&fit=crop';

export const DEMO_CREDENTIALS = { username: 'demo', password: 'Demo@1234' };

const LoginPage: React.FC = () => {
  const { login, demoLogin } = useApp();
  const { query } = useRoute();
  const next = query.get('next') || '/admin';
  const [form, setForm] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState<'form' | 'demo' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const done = () => navigate(next.startsWith('/admin') ? next : '/admin', { replace: true });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('form'); setError(null);
    try { await login(form.username.trim(), form.password); done(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(null); }
  };

  const oneClick = async () => {
    setBusy('demo'); setError(null);
    try { await demoLogin(); done(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(null); }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-forest-900 lg:block">
        <img src={IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-900 via-forest-900/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <p className="eyebrow text-brass-300">Management suite</p>
          <p className="mt-4 max-w-md font-display text-4xl leading-tight text-ivory-50">Everything the front desk, housekeeping and the back office need, in one calm place.</p>
          <ul className="mt-8 space-y-2.5 text-sm text-ivory-100/80">
            {['Reservations, check-in and check-out with live room status', 'Folios, payments and printable invoices', 'Housekeeping, maintenance, staff rota and inventory', 'Occupancy and revenue reports, plus an AI assistant'].map(item => (
              <li key={item} className="flex items-start gap-2.5"><IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-brass-300" />{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Wordmark />
          <a href={href('/')} className="inline-flex items-center gap-2 text-sm text-charcoal-500 hover:text-charcoal-900"><IconArrowLeft className="h-4 w-4" /> Website</a>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <h1 className="font-display text-4xl font-medium">Welcome back</h1>
          <p className="mt-2 text-sm text-charcoal-500">Sign in to the Elysian management suite.</p>

          <div className="mt-8 rounded-2xl border border-brass-100 bg-brass-50 p-5">
            <p className="font-display text-xl font-semibold">Exploring the portfolio demo?</p>
            <p className="mt-1 text-sm text-charcoal-600">Enter as the hotel manager with a private workspace. Sample records stay protected; anything you add, check in or bill is yours alone and expires after a few hours.</p>
            <Button className="mt-4 w-full" size="lg" loading={busy === 'demo'} disabled={busy === 'form'} onClick={oneClick} icon={<IconArrowRight className="h-4 w-4" />}>Enter the demo in one click</Button>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/70 px-4 py-3 text-xs text-charcoal-600">
              <span>Or sign in with <span className="font-mono font-medium text-charcoal-900">{DEMO_CREDENTIALS.username}</span> / <span className="font-mono font-medium text-charcoal-900">{DEMO_CREDENTIALS.password}</span></span>
              <button type="button" className="shrink-0 font-medium text-forest-700 hover:underline" onClick={() => setForm(DEMO_CREDENTIALS)}>Fill in</button>
            </div>
          </div>

          <div className="my-8 flex items-center gap-4 text-xs uppercase tracking-wider text-charcoal-300"><span className="h-px flex-1 bg-ivory-300" />Staff sign in<span className="h-px flex-1 bg-ivory-300" /></div>

          <form onSubmit={submit} className="space-y-4">
            <Field label="Username"><Input required autoComplete="username" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} /></Field>
            <Field label="Password"><Input required type="password" autoComplete="current-password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} /></Field>
            {error && <Notice tone="warning">{error}</Notice>}
            <Button type="submit" variant="secondary" size="lg" className="w-full" loading={busy === 'form'} disabled={busy === 'demo'}>Sign in</Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
