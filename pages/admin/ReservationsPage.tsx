import React, { useEffect, useMemo, useState } from 'react';
import { BookingDrawer } from '../../components/admin/BookingDrawer';
import { NewBookingModal } from '../../components/admin/NewBookingModal';
import { IconCalendar, IconPlus, IconSearch } from '../../components/icons';
import { Button, Card, EmptyState, ErrorState, Input, LoadingRows, PageHeader, Segmented, StatusBadge, Table } from '../../components/ui';
import { dayOf, formatMoney, formatShortDate, pluralize, todayIso } from '../../lib/format';
import { navigate, useRoute } from '../../lib/router';
import type { Booking } from '../../lib/types';
import { useApi } from '../../lib/useApi';

type View = 'all' | 'arrivals' | 'inhouse' | 'departures' | 'upcoming' | 'pending' | 'past';

const VIEWS: Array<{ value: View; label: string; test: (b: Booking, today: string) => boolean }> = [
  { value: 'arrivals', label: 'Arriving today', test: (b, t) => ['Pending', 'Confirmed'].includes(b.status) && dayOf(b.checkIn) === t },
  { value: 'inhouse', label: 'In house', test: b => b.status === 'Checked In' },
  { value: 'departures', label: 'Departing', test: (b, t) => b.status === 'Checked In' && dayOf(b.checkOut) <= t },
  { value: 'upcoming', label: 'Upcoming', test: (b, t) => ['Pending', 'Confirmed'].includes(b.status) && dayOf(b.checkIn) > t },
  { value: 'pending', label: 'To confirm', test: b => b.status === 'Pending' },
  { value: 'past', label: 'Past & cancelled', test: b => ['Checked Out', 'Cancelled', 'No Show'].includes(b.status) },
  { value: 'all', label: 'All', test: () => true },
];

const ReservationsPage: React.FC = () => {
  const { query } = useRoute();
  const { data, loading, error, reload } = useApi<Booking[]>('/bookings?limit=1000');
  const [view, setView] = useState<View>((query.get('view') as View) || 'all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(query.get('open'));
  const [creating, setCreating] = useState(false);

  useEffect(() => { if (query.get('open')) setOpen(query.get('open')); if (query.get('view')) setView(query.get('view') as View); }, [query]);

  const today = todayIso();
  const counts = useMemo(() => Object.fromEntries(VIEWS.map(v => [v.value, (data || []).filter(b => v.test(b, today)).length])), [data, today]);
  const rows = useMemo(() => {
    const test = VIEWS.find(v => v.value === view)?.test || (() => true);
    const needle = search.trim().toLowerCase();
    return (data || [])
      .filter(b => test(b, today))
      .filter(b => !needle || [b.guestName, b.guestEmail, b.bookingReference, b.roomNumber || ''].some(f => f.toLowerCase().includes(needle)))
      .sort((a, b) => (view === 'past' || view === 'all' ? b.checkIn.localeCompare(a.checkIn) : a.checkIn.localeCompare(b.checkIn)));
  }, [data, view, search, today]);

  const close = () => { setOpen(null); if (query.get('open')) navigate('/admin/reservations', { replace: true }); };

  return (
    <>
      <PageHeader eyebrow="Front office" title="Reservations" description="Every stay from request to invoice. Open a reservation to confirm, assign a room, check in, take payment or check out."
        actions={<Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>New reservation</Button>} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented value={view} onChange={setView} options={VIEWS.map(v => ({ value: v.value, label: v.label, count: data ? counts[v.value] : undefined }))} />
        <div className="relative lg:w-72">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300" />
          <Input className="pl-9" placeholder="Guest, email, reference or room" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search reservations" />
        </div>
      </div>

      <Card padded={false}>
        {loading ? <LoadingRows rows={8} /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? (
          <EmptyState icon={<IconCalendar />} title={search ? 'No matching reservations' : 'Nothing here'} message={search ? 'Try a different name, email or reference.' : 'Reservations in this view will appear here.'}
            action={!search && <Button variant="secondary" onClick={() => setCreating(true)}>Create a reservation</Button>} />
        ) : (
          <Table head={['Guest', 'Stay', 'Room', 'Status', 'Payment', 'Total']}>
            {rows.map(b => (
              <tr key={b._id} onClick={() => setOpen(b._id)} className="cursor-pointer transition hover:bg-ivory-50">
                <td className="table-cell">
                  <p className="font-medium text-charcoal-900">{b.guestName}</p>
                  <p className="font-mono text-[11px] text-charcoal-400">{b.bookingReference}</p>
                </td>
                <td className="table-cell whitespace-nowrap">
                  <p>{formatShortDate(b.checkIn)} → {formatShortDate(b.checkOut)}</p>
                  <p className="text-xs text-charcoal-400">{pluralize(b.nights || 0, 'night')} · {pluralize(b.numberOfGuests, 'guest')}</p>
                </td>
                <td className="table-cell whitespace-nowrap">{b.roomNumber ? <><p>{b.roomNumber}</p><p className="text-xs text-charcoal-400">{b.roomType}</p></> : <span className="text-amber-600">Unassigned</span>}</td>
                <td className="table-cell"><StatusBadge status={b.status} /></td>
                <td className="table-cell"><StatusBadge status={b.paymentStatus} /></td>
                <td className="table-cell text-right font-medium tabular-nums">{formatMoney(b.totalAmount, true)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {data && <p className="mt-3 text-xs text-charcoal-400">{pluralize(rows.length, 'reservation')} shown</p>}

      <BookingDrawer bookingId={open} onClose={close} onChanged={reload} />
      <NewBookingModal open={creating} onClose={() => setCreating(false)} onCreated={b => { setCreating(false); reload(); setOpen(b._id); }} />
    </>
  );
};

export default ReservationsPage;
