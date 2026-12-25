import React, { useMemo, useState } from 'react';
import { IconEdit, IconPlus, IconSparkle, IconTrash } from '../../components/icons';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingRows, Modal, PageHeader, Segmented, Select, StatusBadge, Table, Textarea } from '../../components/ui';
import { api } from '../../lib/api';
import { useIsSample } from '../../lib/demo';
import { addDaysIso, formatDayName, formatMoney, todayIso } from '../../lib/format';
import type { Service, ServiceBooking, SpaGymAppointment } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

type Tab = 'appointments' | 'catalogue' | 'log';
type Row<T> = T & { demoSessionId?: string | null };
const CATEGORIES: Service['category'][] = ['Spa & Wellness', 'Gym', 'Dining', 'Meetings & Events', 'Other'];

const ServicesAdminPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('appointments');
  return (
    <>
      <PageHeader eyebrow="Guest services" title="Services & spa" description="Treatments, tables and transfers booked by guests and staff, and the service catalogue shown on the website." />
      <div className="mb-5"><Segmented value={tab} onChange={setTab} options={[{ value: 'appointments', label: 'Appointments' }, { value: 'catalogue', label: 'Catalogue' }, { value: 'log', label: 'Spa & gym log' }]} /></div>
      {tab === 'appointments' ? <Appointments /> : tab === 'catalogue' ? <Catalogue /> : <SpaLog />}
    </>
  );
};

const Appointments: React.FC = () => {
  const { can } = useApp();
  const isSample = useIsSample();
  const { data, loading, error, reload } = useApi<Row<ServiceBooking>[]>('/service-bookings');
  const services = useApi<Service[]>('/services');
  const { busy, run } = useAction();
  const [filter, setFilter] = useState<'Upcoming' | 'Completed' | 'all'>('Upcoming');
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ServiceBooking | null>(null);

  const rows = useMemo(() => (data || []).filter(b => filter === 'all' || b.status === filter), [data, filter]);
  const act = async (key: string, fn: () => Promise<unknown>, success: string) => { if (await run(key, fn, success)) reload(); };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'Upcoming', label: 'Upcoming' }, { value: 'Completed', label: 'Completed' }, { value: 'all', label: 'All' }]} />
        <Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>Book a service</Button>
      </div>
      <Card padded={false}>
        {loading ? <LoadingRows /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? <EmptyState icon={<IconSparkle />} title="No appointments in this view" /> : (
          <Table head={['When', 'Service', 'Guest', 'Staff', 'Status', 'Payment', '']}>
            {rows.map(b => {
              const service = typeof b.service === 'object' ? b.service : null;
              const staff = b.assignedStaff && typeof b.assignedStaff === 'object' ? b.assignedStaff.name : '—';
              const sample = isSample(b);
              return (
                <tr key={b._id}>
                  <td className="table-cell whitespace-nowrap"><p className="font-medium">{formatDayName(b.bookingDate)}</p><p className="text-xs text-charcoal-400">{b.bookingTime} · {b.duration} min</p></td>
                  <td className="table-cell"><p>{service?.name || 'Service'}</p><p className="text-xs text-charcoal-400">{formatMoney(b.totalPrice)}</p></td>
                  <td className="table-cell"><p>{b.guestName}</p><p className="text-xs text-charcoal-400">{b.guestEmail}</p></td>
                  <td className="table-cell">{staff}</td>
                  <td className="table-cell"><StatusBadge status={b.status} /></td>
                  <td className="table-cell"><StatusBadge status={b.paymentStatus} /></td>
                  <td className="table-cell">
                    {sample ? <Badge tone="muted">Sample</Badge> : (
                      <div className="flex justify-end gap-1">
                        {b.status === 'Upcoming' && <Button size="sm" variant="secondary" loading={busy === b._id + 'c'} onClick={() => act(b._id + 'c', () => api.patch(`/service-bookings/${b._id}/status`, { status: 'Completed' }), 'Marked as completed.')}>Complete</Button>}
                        {b.paymentStatus === 'Pending' && b.status !== 'Cancelled' && <Button size="sm" variant="ghost" loading={busy === b._id + 'p'} onClick={() => act(b._id + 'p', () => api.put(`/service-bookings/${b._id}`, { paymentStatus: 'Paid' }), 'Payment recorded.')}>Paid</Button>}
                        {b.status === 'Upcoming' && <Button size="sm" variant="ghost" loading={busy === b._id + 'x'} onClick={() => act(b._id + 'x', () => api.patch(`/service-bookings/${b._id}/status`, { status: 'Cancelled' }), 'Appointment cancelled.')}>Cancel</Button>}
                        {can('Admin', 'Manager') && <Button size="sm" variant="ghost" aria-label="Delete" icon={<IconTrash className="h-4 w-4" />} onClick={() => setDeleting(b)} />}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      {creating && <BookServiceModal services={services.data || []} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); reload(); }} />}
      <ConfirmDialog open={Boolean(deleting)} title="Delete this appointment?" danger confirmLabel="Delete" busy={busy === 'del'} onCancel={() => setDeleting(null)}
        onConfirm={async () => { if (deleting) await act('del', () => api.del(`/service-bookings/${deleting._id}`), 'Appointment deleted.'); setDeleting(null); }}
        message={deleting ? `${deleting.guestName}, ${formatDayName(deleting.bookingDate)} at ${deleting.bookingTime}.` : ''} />
    </>
  );
};

const BookServiceModal: React.FC<{ services: Service[]; onClose: () => void; onCreated: () => void }> = ({ services, onClose, onCreated }) => {
  const { busy, run } = useAction();
  const available = services.filter(s => s.isAvailable);
  const [form, setForm] = useState({ service: available[0]?._id || '', guestName: '', guestEmail: '', guestPhone: '', bookingDate: todayIso(), bookingTime: '10:00', notes: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (await run('save', () => api.post('/service-bookings', form), 'Appointment booked.')) onCreated(); };
  return (
    <Modal open onClose={onClose} title="Book a service" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="svc-form" loading={busy === 'save'}>Book</Button></>}>
      <form id="svc-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Service" className="sm:col-span-2"><Select required value={form.service} onChange={set('service')}>{available.map(s => <option key={s._id} value={s._id}>{s.name} · {s.duration} min · {formatMoney(s.price)}</option>)}</Select></Field>
        <Field label="Date"><Input type="date" required min={todayIso()} max={addDaysIso(todayIso(), 180)} value={form.bookingDate} onChange={set('bookingDate')} /></Field>
        <Field label="Time"><Input type="time" required step={900} value={form.bookingTime} onChange={set('bookingTime')} /></Field>
        <Field label="Guest name"><Input required minLength={2} value={form.guestName} onChange={set('guestName')} /></Field>
        <Field label="Email"><Input required type="email" value={form.guestEmail} onChange={set('guestEmail')} /></Field>
        <Field label="Phone" optional><Input value={form.guestPhone} onChange={set('guestPhone')} /></Field>
        <Field label="Notes" optional><Input maxLength={300} value={form.notes} onChange={set('notes')} /></Field>
      </form>
    </Modal>
  );
};

const Catalogue: React.FC = () => {
  const { can } = useApp();
  const isSample = useIsSample();
  const { data, loading, error, reload } = useApi<Row<Service>[]>('/services');
  const { busy, run } = useAction();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const manage = can('Admin', 'Manager');
  const act = async (key: string, fn: () => Promise<unknown>, success: string) => { if (await run(key, fn, success)) reload(); };

  return (
    <>
      {manage && <div className="mb-4 flex justify-end"><Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add service</Button></div>}
      {loading ? <Card padded={false}><LoadingRows /></Card> : error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(data || []).map(s => {
            const sample = isSample(s);
            return (
              <Card key={s._id} padded={false} className="overflow-hidden">
                {s.imageUrls?.[0] && <img src={s.imageUrls[0]} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="eyebrow">{s.category}</p><h3 className="mt-1 font-display text-xl font-semibold">{s.name}</h3></div>
                    {s.isAvailable ? <Badge tone="forest" dot>On sale</Badge> : <Badge tone="muted" dot>Paused</Badge>}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-charcoal-500">{s.description}</p>
                  <p className="mt-3 text-sm font-medium">{s.price > 0 ? formatMoney(s.price) : 'Complimentary'} <span className="font-normal text-charcoal-400">· {s.duration} min</span></p>
                  {manage && (sample ? <p className="mt-3 text-xs text-charcoal-400"><Badge tone="muted">Sample</Badge> Protected in the demo.</p> : (
                    <div className="mt-4 flex gap-2 border-t border-ivory-100 pt-4">
                      <Button size="sm" variant="secondary" icon={<IconEdit className="h-4 w-4" />} onClick={() => setEditing(s)}>Edit</Button>
                      <Button size="sm" variant="ghost" loading={busy === s._id} onClick={() => act(s._id, () => api.put(`/services/${s._id}`, { isAvailable: !s.isAvailable }), s.isAvailable ? 'Paused on the website.' : 'Back on sale.')}>{s.isAvailable ? 'Pause' : 'Resume'}</Button>
                      <Button size="sm" variant="ghost" className="ml-auto" aria-label="Delete" icon={<IconTrash className="h-4 w-4" />} onClick={() => setDeleting(s)} />
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {editing && <ServiceForm service={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <ConfirmDialog open={Boolean(deleting)} title={`Delete ${deleting?.name}?`} danger confirmLabel="Delete" busy={busy === 'del'} onCancel={() => setDeleting(null)}
        onConfirm={async () => { if (deleting) await act('del', () => api.del(`/services/${deleting._id}`), 'Service deleted.'); setDeleting(null); }}
        message="It disappears from the website. Past appointments keep their record." />
    </>
  );
};

const ServiceForm: React.FC<{ service: Service | null; onClose: () => void; onSaved: () => void }> = ({ service, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({ name: service?.name || '', category: service?.category || 'Spa & Wellness', description: service?.description || '', price: String(service?.price ?? ''), duration: String(service?.duration ?? 60), imageUrl: service?.imageUrls?.[0] || '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { name: form.name, category: form.category, description: form.description, price: Number(form.price), duration: Number(form.duration), imageUrls: form.imageUrl ? [form.imageUrl] : [] };
    if (await run('save', () => (service ? api.put(`/services/${service._id}`, body) : api.post('/services', { ...body, isAvailable: true })), service ? 'Service updated.' : 'Service added.')) onSaved();
  };
  return (
    <Modal open onClose={onClose} title={service ? 'Edit service' : 'Add a service'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="service-form" loading={busy === 'save'}>Save</Button></>}>
      <form id="service-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2"><Input required maxLength={80} value={form.name} onChange={set('name')} /></Field>
        <Field label="Category"><Select value={form.category} onChange={set('category')}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Price (USD)"><Input required type="number" min="0" max="10000" value={form.price} onChange={set('price')} /></Field>
          <Field label="Minutes"><Input required type="number" min="5" max="600" value={form.duration} onChange={set('duration')} /></Field>
        </div>
        <Field label="Description" className="sm:col-span-2"><Textarea required rows={3} maxLength={600} value={form.description} onChange={set('description')} /></Field>
        <Field label="Photo URL" optional className="sm:col-span-2"><Input type="url" pattern="https://.*" placeholder="https://" value={form.imageUrl} onChange={set('imageUrl')} /></Field>
      </form>
    </Modal>
  );
};

const SpaLog: React.FC = () => {
  const isSample = useIsSample();
  const { data, loading, error, reload } = useApi<Row<SpaGymAppointment>[]>('/spa-gym');
  const { busy, run } = useAction();
  const [form, setForm] = useState({ service: 'Fitness Centre', guestName: '', time: '07:00' });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run('add', () => api.post('/spa-gym', { ...form, status: 'Confirmed' }), 'Added to today’s log.')) { setForm(f => ({ ...f, guestName: '' })); reload(); }
  };
  const rows = [...(data || [])].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card padded={false}>
        {loading ? <LoadingRows /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? <EmptyState title="The log is empty" message="Walk-in gym and spa visits appear here." /> : (
          <Table head={['Time', 'Service', 'Guest', 'Status', '']}>
            {rows.map(a => (
              <tr key={a._id}>
                <td className="table-cell font-medium tabular-nums">{a.time}</td>
                <td className="table-cell">{a.service}</td>
                <td className="table-cell">{a.guestName}</td>
                <td className="table-cell"><StatusBadge status={a.status} /></td>
                <td className="table-cell text-right">{isSample(a) ? <Badge tone="muted">Sample</Badge> : a.status === 'Confirmed' && <Button size="sm" variant="secondary" loading={busy === a._id} onClick={async () => { if (await run(a._id, () => api.patch(`/spa-gym/${a._id}`, { status: 'Completed' }), 'Marked as completed.')) reload(); }}>Complete</Button>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card>
        <h3 className="font-display text-xl font-semibold">Log a visit</h3>
        <form onSubmit={add} className="mt-4 space-y-3">
          <Field label="Service"><Select value={form.service} onChange={e => setForm(f => ({ ...f, service: e.target.value }))}>{['Fitness Centre', 'Signature Massage', 'Hammam Ritual', 'Pool', 'Personal training'].map(s => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Guest"><Input required minLength={2} maxLength={80} value={form.guestName} onChange={e => setForm(f => ({ ...f, guestName: e.target.value }))} /></Field>
          <Field label="Time"><Input type="time" required value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} /></Field>
          <Button type="submit" className="w-full" loading={busy === 'add'}>Add to log</Button>
        </form>
      </Card>
    </div>
  );
};

export default ServicesAdminPage;
