import React, { useEffect, useState } from 'react';
import { BookingDrawer } from '../../components/admin/BookingDrawer';
import { NewBookingModal } from '../../components/admin/NewBookingModal';
import { IconEdit, IconPlus, IconSearch, IconUsers } from '../../components/icons';
import { Avatar, Badge, Button, Card, DetailRow, Drawer, EmptyState, ErrorState, Field, Input, LoadingRows, Modal, PageHeader, Select, StatusBadge, Table, Textarea, type Tone } from '../../components/ui';
import { api, qs } from '../../lib/api';
import { formatDate, formatMoney, formatShortDate } from '../../lib/format';
import type { Booking, Guest } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

const TIER_TONE: Record<string, Tone> = { Bronze: 'neutral', Silver: 'sky', Gold: 'brass', Platinum: 'forest', Diamond: 'forest' };

const useDebounced = (value: string, ms = 300) => {
  const [v, setV] = useState(value);
  useEffect(() => { const t = window.setTimeout(() => setV(value), ms); return () => window.clearTimeout(t); }, [value, ms]);
  return v;
};

const GuestsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const { data, loading, error, reload } = useApi<Guest[]>(`/guests${qs({ search: term })}`);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Guest | 'new' | null>(null);

  return (
    <>
      <PageHeader eyebrow="Front office" title="Guests" description="Profiles, stay history, preferences and loyalty."
        actions={<Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add guest</Button>} />
      <div className="relative mb-4 max-w-sm">
        <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300" />
        <Input className="pl-9" placeholder="Name, email or phone" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search guests" />
      </div>
      <Card padded={false}>
        {loading ? <LoadingRows rows={8} /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyState icon={<IconUsers />} title={term ? 'No guests match' : 'No guests yet'} message={term ? 'Try part of the name, email or phone number.' : 'Guest profiles are created with each reservation.'} />
        ) : (
          <Table head={['Guest', 'Contact', 'Loyalty', 'Stays', 'Spent', 'Last visit']}>
            {data.map(g => (
              <tr key={g._id} className="cursor-pointer transition hover:bg-ivory-50" onClick={() => setSelected(g._id)}>
                <td className="table-cell"><div className="flex items-center gap-3"><Avatar name={`${g.firstName} ${g.lastName}`} /><span><p className="font-medium text-charcoal-900">{g.firstName} {g.lastName}</p>{g.nationality && <p className="text-xs text-charcoal-400">{g.nationality}</p>}</span></div></td>
                <td className="table-cell"><p>{g.email}</p><p className="text-xs text-charcoal-400">{g.phone}</p></td>
                <td className="table-cell"><Badge tone={TIER_TONE[g.loyaltyTier] || 'neutral'}>{g.loyaltyTier}</Badge><p className="mt-1 text-xs tabular-nums text-charcoal-400">{g.loyaltyPoints.toLocaleString()} pts</p></td>
                <td className="table-cell tabular-nums">{g.totalBookings}</td>
                <td className="table-cell tabular-nums">{formatMoney(g.totalSpent)}</td>
                <td className="table-cell whitespace-nowrap">{g.lastVisitDate ? formatDate(g.lastVisitDate) : '—'}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {selected && <GuestDrawer id={selected} onClose={() => setSelected(null)} onChanged={reload} onEdit={g => setEditing(g)} />}
      {editing && <GuestForm guest={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={g => { setEditing(null); reload(); setSelected(g._id); }} />}
    </>
  );
};

const GuestDrawer: React.FC<{ id: string; onClose: () => void; onChanged: () => void; onEdit: (g: Guest) => void }> = ({ id, onClose, onChanged, onEdit }) => {
  const { can } = useApp();
  const { data, loading, error, reload } = useApi<{ guest: Guest; recentBookings: Booking[] }>(`/guests/${id}`);
  const { busy, run } = useAction();
  const [points, setPoints] = useState('');
  const [booking, setBooking] = useState<string | null>(null);
  const [newBooking, setNewBooking] = useState(false);
  const guest = data?.guest;

  const loyalty = async (kind: 'points' | 'redeem') => {
    const ok = await run(kind, () => api.post(`/guests/${id}/loyalty/${kind}`, { points: Number(points) }), kind === 'points' ? `${points} points added.` : `${points} points redeemed.`);
    if (ok) { setPoints(''); reload(); onChanged(); }
  };

  return (
    <>
      <Drawer open onClose={onClose} title={guest ? `${guest.firstName} ${guest.lastName}` : 'Guest'}
        subtitle={guest && <span className="flex items-center gap-2"><Badge tone={TIER_TONE[guest.loyaltyTier] || 'neutral'}>{guest.loyaltyTier}</Badge><span className="font-mono text-xs">{guest.membershipNumber}</span></span>}
        footer={guest && <><Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setNewBooking(true)}>New reservation</Button><Button variant="secondary" icon={<IconEdit className="h-4 w-4" />} onClick={() => onEdit(guest)}>Edit profile</Button></>}>
        {loading ? <LoadingRows rows={6} /> : error ? <ErrorState message={error} onRetry={reload} /> : guest && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3">
              {[['Stays', guest.totalBookings], ['Nights', guest.totalNights], ['Spent', formatMoney(guest.totalSpent)]].map(([k, v]) => (
                <div key={k as string} className="rounded-2xl border border-ivory-200 bg-white p-4 text-center"><p className="text-[11px] uppercase tracking-wider text-charcoal-400">{k}</p><p className="mt-1 font-display text-2xl font-semibold tabular-nums">{v}</p></div>
              ))}
            </div>
            <section className="rounded-2xl border border-ivory-200 bg-white p-5">
              <div className="divide-y divide-ivory-100">
                <DetailRow label="Email">{guest.email}</DetailRow>
                <DetailRow label="Phone">{guest.phone}</DetailRow>
                <DetailRow label="Nationality">{guest.nationality || '—'}</DetailRow>
                <DetailRow label="ID">{guest.idType ? `${guest.idType} · ${guest.idNumber || ''}` : '—'}</DetailRow>
                <DetailRow label="Prefers">{[guest.preferences?.roomType, guest.preferences?.bedType].filter(Boolean).join(' · ') || '—'}</DetailRow>
                <DetailRow label="Status"><StatusBadge status={guest.status} /></DetailRow>
              </div>
              {guest.notes && <p className="mt-3 rounded-xl bg-ivory-100/70 px-4 py-3 text-sm text-charcoal-600">{guest.notes}</p>}
            </section>
            <section className="rounded-2xl border border-ivory-200 bg-white p-5">
              <h3 className="font-display text-lg font-semibold">Loyalty · {guest.loyaltyPoints.toLocaleString()} points</h3>
              <p className="mt-0.5 text-xs text-charcoal-400">One point per dollar on completed stays. Silver from 500, Gold 2,000, Platinum 5,000.</p>
              <div className="mt-3 flex gap-2">
                <Input type="number" min="1" max="100000" placeholder="Points" value={points} onChange={e => setPoints(e.target.value)} aria-label="Points" />
                {can('Admin', 'Manager') && <Button variant="secondary" disabled={!points} loading={busy === 'points'} onClick={() => loyalty('points')}>Add</Button>}
                <Button variant="secondary" disabled={!points} loading={busy === 'redeem'} onClick={() => loyalty('redeem')}>Redeem</Button>
              </div>
            </section>
            <section className="rounded-2xl border border-ivory-200 bg-white p-5">
              <h3 className="font-display text-lg font-semibold">Recent stays</h3>
              {data!.recentBookings.length === 0 ? <p className="mt-2 text-sm text-charcoal-400">No stays yet.</p> : (
                <ul className="mt-2 divide-y divide-ivory-100">
                  {data!.recentBookings.map(b => (
                    <li key={b._id}>
                      <button type="button" onClick={() => setBooking(b._id)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:text-forest-700">
                        <span><span className="block text-sm font-medium">{formatShortDate(b.checkIn)} → {formatShortDate(b.checkOut)}</span><span className="text-xs text-charcoal-400">{b.roomNumber ? `Room ${b.roomNumber} · ` : ''}{b.roomType}</span></span>
                        <span className="flex items-center gap-3"><span className="text-sm tabular-nums">{formatMoney(b.totalAmount)}</span><StatusBadge status={b.status} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </Drawer>
      <BookingDrawer bookingId={booking} onClose={() => setBooking(null)} onChanged={reload} />
      {guest && <NewBookingModal open={newBooking} preset={{ guest }} onClose={() => setNewBooking(false)} onCreated={b => { setNewBooking(false); reload(); setBooking(b._id); }} />}
    </>
  );
};

const GuestForm: React.FC<{ guest: Guest | null; onClose: () => void; onSaved: (g: Guest) => void }> = ({ guest, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({
    firstName: guest?.firstName || '', lastName: guest?.lastName || '', email: guest?.email || '', phone: guest?.phone || '',
    nationality: guest?.nationality || '', idType: guest?.idType || '', idNumber: guest?.idNumber || '',
    roomType: guest?.preferences?.roomType || '', bedType: guest?.preferences?.bedType || '', status: guest?.status || 'Active', notes: guest?.notes || '',
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { roomType, bedType, idType, ...rest } = form;
    const body = { ...rest, ...(idType ? { idType } : {}), preferences: { ...(guest?.preferences || {}), roomType, bedType } };
    const saved = await run('save', () => (guest ? api.put<Guest>(`/guests/${guest._id}`, body) : api.post<Guest>('/guests', body)), guest ? 'Profile updated.' : 'Guest added.');
    if (saved) onSaved(saved);
  };

  return (
    <Modal open onClose={onClose} title={guest ? 'Edit guest profile' : 'Add a guest'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="guest-form" loading={busy === 'save'}>Save</Button></>}>
      <form id="guest-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="First name"><Input required maxLength={60} value={form.firstName} onChange={set('firstName')} /></Field>
        <Field label="Last name"><Input required maxLength={60} value={form.lastName} onChange={set('lastName')} /></Field>
        <Field label="Email"><Input required type="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Phone"><Input required minLength={6} maxLength={25} value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Nationality" optional><Input maxLength={60} value={form.nationality} onChange={set('nationality')} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="ID type" optional><Select value={form.idType} onChange={set('idType')}><option value="">—</option>{['Passport', 'ID Card', 'Driver License', 'Other'].map(t => <option key={t}>{t}</option>)}</Select></Field>
          <Field label="ID number" optional><Input maxLength={40} value={form.idNumber} onChange={set('idNumber')} /></Field>
        </div>
        <Field label="Preferred room" optional><Input maxLength={40} placeholder="High floor, Suite…" value={form.roomType} onChange={set('roomType')} /></Field>
        <Field label="Preferred bed" optional><Input maxLength={40} placeholder="King" value={form.bedType} onChange={set('bedType')} /></Field>
        <Field label="Status"><Select value={form.status} onChange={set('status')}>{['Active', 'Inactive', 'Blacklisted'].map(s => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Internal notes" optional className="sm:col-span-2"><Textarea rows={2} maxLength={500} value={form.notes} onChange={set('notes')} /></Field>
      </form>
    </Modal>
  );
};

export default GuestsPage;
