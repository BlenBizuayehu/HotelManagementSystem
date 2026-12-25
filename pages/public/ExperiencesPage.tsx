import React, { useEffect, useState } from 'react';
import { IconCheck, IconClock, IconSparkle } from '../../components/icons';
import { PublicLayout } from '../../components/site/SiteChrome';
import { Button, EmptyState, ErrorState, Field, Input, Modal, Notice, Select, Skeleton, Textarea } from '../../components/ui';
import { api } from '../../lib/api';
import { addDaysIso, formatDayName, formatMoney, todayIso } from '../../lib/format';
import { useRoute } from '../../lib/router';
import type { Service, ServiceBooking } from '../../lib/types';
import { useApi } from '../../lib/useApi';

const CATEGORY_ORDER = ['Spa & Wellness', 'Dining', 'Gym', 'Meetings & Events', 'Other'];
const TIMES = ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '19:30', '20:00'];

const ExperiencesPage: React.FC = () => {
  const { query } = useRoute();
  const { data, loading, error, reload } = useApi<Service[]>('/services');
  const [selected, setSelected] = useState<Service | null>(null);

  useEffect(() => {
    const id = query.get('service');
    if (id && data) setSelected(data.find(s => s._id === id) || null);
  }, [data, query]);

  const services = (data || []).filter(s => s.isAvailable !== false);
  const groups = CATEGORY_ORDER.map(c => ({ category: c, items: services.filter(s => s.category === c) })).filter(g => g.items.length);

  return (
    <PublicLayout>
      <section className="border-b border-ivory-200 bg-ivory-100/60">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <p className="eyebrow">Experiences</p>
          <h1 className="mt-3 font-display text-5xl font-medium">Slow mornings, long dinners</h1>
          <p className="mt-3 max-w-2xl text-charcoal-500">Reserve a treatment, a table or a transfer. Our team confirms every request personally.</p>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        {loading ? <div className="grid gap-8 md:grid-cols-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-64 rounded-2xl" />)}</div>
          : error ? <ErrorState message={error} onRetry={reload} />
          : groups.length === 0 ? <EmptyState icon={<IconSparkle />} title="Experiences coming soon" message="Services appear here once the demo data has been loaded." />
          : groups.map(group => (
            <section key={group.category} className="mb-16">
              <h2 className="font-display text-3xl font-medium">{group.category}</h2>
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                {group.items.map(service => (
                  <article key={service._id} className="flex overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-soft">
                    {service.imageUrls?.[0] && <img src={service.imageUrls[0]} alt="" loading="lazy" className="hidden w-48 shrink-0 object-cover sm:block" />}
                    <div className="flex flex-1 flex-col p-6">
                      <h3 className="font-display text-2xl font-semibold">{service.name}</h3>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-charcoal-500">{service.description}</p>
                      <div className="mt-5 flex items-center justify-between">
                        <span className="inline-flex items-center gap-3 text-sm text-charcoal-600">
                          <span className="font-medium text-charcoal-900">{service.price > 0 ? formatMoney(service.price) : 'Complimentary'}</span>
                          <span className="inline-flex items-center gap-1 text-charcoal-400"><IconClock className="h-4 w-4" />{service.duration} min</span>
                        </span>
                        <Button size="sm" variant="secondary" onClick={() => setSelected(service)}>Reserve</Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
      </div>
      {selected && <ReserveService service={selected} onClose={() => setSelected(null)} />}
    </PublicLayout>
  );
};

const ReserveService: React.FC<{ service: Service; onClose: () => void }> = ({ service, onClose }) => {
  const [form, setForm] = useState({ guestName: '', guestEmail: '', guestPhone: '', bookingDate: addDaysIso(todayIso(), 1), bookingTime: '10:00', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ServiceBooking | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { setDone(await api.post<ServiceBooking>('/service-bookings', { ...form, service: service._id })); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} title={done ? 'Request received' : service.name} description={done ? undefined : `${service.duration} minutes · ${service.price > 0 ? formatMoney(service.price) : 'complimentary'}`}
      footer={done ? <Button onClick={onClose}>Done</Button> : <><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="reserve-service" loading={busy}>Send request</Button></>}>
      {done ? (
        <div className="flex gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest-700"><IconCheck /></div>
          <p className="text-sm leading-relaxed text-charcoal-600">We have pencilled in <strong className="font-medium">{service.name}</strong> on {formatDayName(done.bookingDate)} at {done.bookingTime}. A confirmation will follow at {done.guestEmail}.</p>
        </div>
      ) : (
        <form id="reserve-service" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Date"><Input type="date" min={todayIso()} max={addDaysIso(todayIso(), 180)} required value={form.bookingDate} onChange={set('bookingDate')} /></Field>
          <Field label="Time"><Select value={form.bookingTime} onChange={set('bookingTime')}>{TIMES.map(t => <option key={t}>{t}</option>)}</Select></Field>
          <Field label="Full name" className="sm:col-span-2"><Input required minLength={2} maxLength={100} value={form.guestName} onChange={set('guestName')} autoComplete="name" /></Field>
          <Field label="Email"><Input required type="email" value={form.guestEmail} onChange={set('guestEmail')} autoComplete="email" /></Field>
          <Field label="Phone" optional><Input type="tel" value={form.guestPhone} onChange={set('guestPhone')} autoComplete="tel" /></Field>
          <Field label="Notes" optional className="sm:col-span-2"><Textarea rows={2} maxLength={300} value={form.notes} onChange={set('notes')} placeholder="Allergies, preferences, room number if you are staying with us" /></Field>
          {error && <Notice tone="warning" className="sm:col-span-2">{error}</Notice>}
        </form>
      )}
    </Modal>
  );
};

export default ExperiencesPage;
