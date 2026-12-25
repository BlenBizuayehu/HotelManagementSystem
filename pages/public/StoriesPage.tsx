import React, { useState } from 'react';
import { IconStar } from '../../components/icons';
import { PublicLayout } from '../../components/site/SiteChrome';
import { Button, ErrorState, Field, Input, Notice, Skeleton, Stars, Textarea, cx } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { Testimonial } from '../../lib/types';
import { useApi } from '../../lib/useApi';

const StoriesPage: React.FC = () => {
  const { data, loading, error, reload, setData } = useApi<Testimonial[]>('/testimonials');
  const [form, setForm] = useState({ name: '', location: '', comment: '', rating: 5 });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMessage(null);
    try {
      const created = await api.post<Testimonial>('/testimonials', form);
      setData(list => [created, ...(list || [])]);
      setForm({ name: '', location: '', comment: '', rating: 5 });
      setMessage({ tone: 'success', text: 'Thank you. Your story has been added.' });
    } catch (err) {
      setMessage({ tone: 'warning', text: (err as Error).message });
    } finally { setBusy(false); }
  };

  const list = data || [];
  const average = list.length ? list.reduce((s, t) => s + t.rating, 0) / list.length : 0;

  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_400px]">
        <div>
          <p className="eyebrow">Guest stories</p>
          <h1 className="mt-3 font-display text-5xl font-medium">In their words</h1>
          {list.length > 0 && <p className="mt-4 flex items-center gap-3 text-charcoal-500"><Stars rating={average} /> {average.toFixed(1)} from {list.length} guests</p>}
          <div className="mt-10 space-y-5">
            {loading ? [0, 1, 2].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)
              : error ? <ErrorState message={error} onRetry={reload} />
              : list.map(t => (
                <figure key={t._id} className="rounded-2xl border border-ivory-200 bg-white p-7 shadow-soft">
                  <Stars rating={t.rating} />
                  <blockquote className="mt-4 font-display text-2xl leading-snug text-charcoal-900">“{t.comment}”</blockquote>
                  <figcaption className="mt-4 text-sm text-charcoal-500">{t.name} · {t.location}{t.createdAt ? ` · ${formatDate(t.createdAt, { month: 'long', year: 'numeric' })}` : ''}</figcaption>
                </figure>
              ))}
          </div>
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <form onSubmit={submit} className="space-y-4 rounded-3xl border border-ivory-200 bg-white p-7 shadow-lift">
            <h2 className="font-display text-3xl font-medium">Share your stay</h2>
            <fieldset>
              <legend className="label">Rating</legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" onClick={() => setForm(f => ({ ...f, rating: n }))} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={form.rating === n}
                    className={cx('rounded p-0.5 transition', n <= form.rating ? 'text-brass-500' : 'text-ivory-300 hover:text-brass-300')}>
                    <IconStar className="h-7 w-7" fill={n <= form.rating ? 'currentColor' : 'none'} />
                  </button>
                ))}
              </div>
            </fieldset>
            <Field label="Your name"><Input required minLength={2} maxLength={60} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Where you are from"><Input required minLength={2} maxLength={60} value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} /></Field>
            <Field label="Your story" hint={`${form.comment.length}/600`}><Textarea required minLength={10} maxLength={600} rows={4} value={form.comment} onChange={e => setForm(f => ({ ...f, comment: e.target.value }))} /></Field>
            {message && <Notice tone={message.tone}>{message.text}</Notice>}
            <Button type="submit" className="w-full" loading={busy}>Publish my story</Button>
          </form>
        </aside>
      </section>
    </PublicLayout>
  );
};

export default StoriesPage;
