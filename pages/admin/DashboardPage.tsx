import React, { useMemo, useState } from 'react';
import { BookingDrawer } from '../../components/admin/BookingDrawer';
import { ColumnChart } from '../../components/admin/ColumnChart';
import { NewBookingModal } from '../../components/admin/NewBookingModal';
import { IconBed, IconBox, IconBroom, IconCard, IconDoorIn, IconDoorOut, IconPlus } from '../../components/icons';
import { Avatar, Button, Card, EmptyState, ErrorState, PageHeader, SectionTitle, Skeleton, StatCard, StatusBadge, cx } from '../../components/ui';
import { api, qs } from '../../lib/api';
import { addDaysIso, dayOf, formatMoney, formatShortDate, pluralize, todayIso } from '../../lib/format';
import { navigate } from '../../lib/router';
import type { Booking, DashboardStats, OccupancyState, Room } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

const BOARD_STYLE: Record<OccupancyState, string> = {
  Occupied: 'border-forest-600 bg-forest-700 text-ivory-50',
  Departing: 'border-brass-400 bg-brass-50 text-brass-700',
  Arriving: 'border-[#9DB0C2] bg-[#EEF2F6] text-[#3C5266]',
  Vacant: 'border-ivory-300 bg-white text-charcoal-700',
  Blocked: 'border-clay-100 bg-clay-50 text-clay-600',
};

interface RevenueReport { revenueByPeriod: Record<string, { totalRevenue: number; bookings: number }>; totalRevenue: number }

const DashboardPage: React.FC = () => {
  const { user, can } = useApp();
  const stats = useApi<DashboardStats>('/reports/dashboard');
  const active = useApi<Booking[]>(`/bookings${qs({ status: 'Pending,Confirmed,Checked In', limit: 500 })}`);
  const rooms = useApi<Room[]>('/rooms');
  const start = addDaysIso(todayIso(), -13);
  const revenue = useApi<RevenueReport>(can('Admin', 'Manager') ? `/reports/revenue${qs({ startDate: start, endDate: addDaysIso(todayIso(), 1), groupBy: 'day' })}` : null);
  const [open, setOpen] = useState<string | null>(null);
  const [newBooking, setNewBooking] = useState(false);
  const { busy, run } = useAction();

  const refreshAll = () => { stats.reload(); active.reload(); rooms.reload(); revenue.reload(); };

  const today = todayIso();
  const lists = useMemo(() => {
    const all = active.data || [];
    return {
      arrivals: all.filter(b => ['Pending', 'Confirmed'].includes(b.status) && dayOf(b.checkIn) === today),
      departures: all.filter(b => b.status === 'Checked In' && dayOf(b.checkOut) <= today),
      inHouse: all.filter(b => b.status === 'Checked In'),
      pending: all.filter(b => b.status === 'Pending'),
    };
  }, [active.data, today]);

  const chart = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const day = addDaysIso(start, i);
    const entry = revenue.data?.revenueByPeriod?.[day];
    return { label: formatShortDate(day), value: Math.round(entry?.totalRevenue || 0), detail: entry ? pluralize(entry.bookings, 'check-out') : 'no check-outs' };
  }), [revenue.data, start]);

  const quick = async (b: Booking, status: 'Checked In' | 'Checked Out' | 'Confirmed') => {
    if (status === 'Checked In' && !b.roomNumber) { setOpen(b._id); return; }
    const done = await run(b._id + status, () => api.patch(`/bookings/${b._id}/status`, { status }),
      status === 'Checked In' ? `${b.guestName} is checked in to room ${b.roomNumber}.` : status === 'Checked Out' ? `${b.guestName} has checked out.` : 'Reservation confirmed.');
    if (done) refreshAll();
  };

  const s = stats.data;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <PageHeader eyebrow="Dashboard" title={`${greeting}, ${user?.displayName?.split(' ')[0] || 'there'}`}
        description="Today's arrivals, departures and the state of the house."
        actions={<Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setNewBooking(true)}>New reservation</Button>} />

      {stats.error ? <Card><ErrorState message={stats.error} onRetry={stats.reload} /></Card> : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {!s ? [0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[132px] rounded-2xl" />) : (
            <>
              <StatCard label="Occupancy" value={`${Math.round(Number(s.occupancyRate))}%`} detail={`${s.occupiedRooms ?? s.currentOccupancy} of ${s.totalRooms - (s.blockedRooms || 0)} sellable rooms`} icon={<IconBed />} onClick={() => navigate('/admin/rooms')} />
              <StatCard label="Arrivals" value={s.todayCheckIns} detail={`${s.pendingBookings} awaiting confirmation`} icon={<IconDoorIn />} onClick={() => navigate('/admin/reservations?view=arrivals')} />
              <StatCard label="Departures" value={s.todayCheckOuts} detail={`${s.currentOccupancy} guests in house`} icon={<IconDoorOut />} onClick={() => navigate('/admin/reservations?view=departures')} />
              <StatCard label="Taken today" value={formatMoney(s.todayRevenue)} detail={`${s.availableRooms} rooms still free tonight`} icon={<IconCard />} />
            </>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <MovementList title="Arrivals today" empty="No more arrivals today." loading={active.loading} error={active.error} onRetry={active.reload}
          items={lists.arrivals} onOpen={setOpen}
          action={b => b.status === 'Pending'
            ? <Button size="sm" variant="secondary" loading={busy === b._id + 'Confirmed'} onClick={() => quick(b, 'Confirmed')}>Confirm</Button>
            : <Button size="sm" loading={busy === b._id + 'Checked In'} onClick={() => quick(b, 'Checked In')}>{b.roomNumber ? 'Check in' : 'Assign room'}</Button>} />
        <MovementList title="Departures today" empty="Everyone due out has left." loading={active.loading} error={active.error} onRetry={active.reload}
          items={lists.departures} onOpen={setOpen}
          action={b => (b.balanceAmount ?? 0) > 0.009
            ? <Button size="sm" variant="secondary" onClick={() => setOpen(b._id)}>Settle {formatMoney(b.balanceAmount, true)}</Button>
            : <Button size="sm" loading={busy === b._id + 'Checked Out'} onClick={() => quick(b, 'Checked Out')}>Check out</Button>} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <SectionTitle title="Room board" subtitle="Tonight, room by room" action={<Button size="sm" variant="ghost" onClick={() => navigate('/admin/rooms')}>Manage rooms</Button>} />
          {rooms.loading ? <Skeleton className="h-48 w-full" /> : rooms.error ? <ErrorState message={rooms.error} onRetry={rooms.reload} /> : (
            <>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {(rooms.data || []).map(r => {
                  const state = r.occupancy?.state || 'Vacant';
                  return (
                    <button key={r._id} type="button" onClick={() => r.occupancy?.bookingId ? setOpen(r.occupancy.bookingId) : navigate('/admin/rooms')}
                      title={`${r.name}: ${state}${r.occupancy?.guestName ? ` · ${r.occupancy.guestName}` : ''}`}
                      className={cx('rounded-xl border px-2 py-3 text-left transition hover:shadow-soft', BOARD_STYLE[state])}>
                      <span className="block font-display text-xl font-semibold leading-none">{r.roomNumber}</span>
                      <span className="mt-1.5 block truncate text-[10px] font-medium uppercase tracking-wider opacity-80">{state}</span>
                      {r.housekeepingStatus === 'Needs Cleaning' && state !== 'Blocked' && <span className="mt-1 block text-[10px] opacity-80">needs cleaning</span>}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-charcoal-500">
                {(Object.keys(BOARD_STYLE) as OccupancyState[]).map(k => <span key={k} className="inline-flex items-center gap-1.5"><span className={cx('h-2.5 w-2.5 rounded-sm border', BOARD_STYLE[k])} />{k}</span>)}
              </div>
            </>
          )}
        </Card>

        <div className="space-y-6">
          {can('Admin', 'Manager') && (
            <Card>
              <SectionTitle title="Revenue, last 14 days" subtitle={revenue.data ? `${formatMoney(revenue.data.totalRevenue)} from completed stays, by check-out day` : 'Completed stays by check-out day'} />
              {revenue.loading ? <Skeleton className="h-52 w-full" /> : revenue.error ? <ErrorState message={revenue.error} onRetry={revenue.reload} />
                : <ColumnChart data={chart} format={v => formatMoney(v)} height={170} caption="Revenue per day over the last 14 days" />}
            </Card>
          )}
          <Card>
            <SectionTitle title="Needs attention" />
            <ul className="divide-y divide-ivory-100 text-sm">
              <AttentionRow icon={<IconBroom className="h-4 w-4" />} label="Housekeeping tasks open" value={s?.pendingHousekeeping} onClick={() => navigate('/admin/housekeeping')} />
              <AttentionRow icon={<IconDoorIn className="h-4 w-4" />} label="Reservations awaiting confirmation" value={s?.pendingBookings} onClick={() => navigate('/admin/reservations?view=pending')} />
              {can('Admin') && <AttentionRow icon={<IconBox className="h-4 w-4" />} label="Stock items at or below reorder level" value={s?.lowStockItems} onClick={() => navigate('/admin/inventory')} />}
              <AttentionRow icon={<IconBed className="h-4 w-4" />} label="Rooms out of service" value={s?.blockedRooms} onClick={() => navigate('/admin/rooms')} />
            </ul>
          </Card>
        </div>
      </div>

      <BookingDrawer bookingId={open} onClose={() => setOpen(null)} onChanged={refreshAll} />
      <NewBookingModal open={newBooking} onClose={() => setNewBooking(false)} onCreated={b => { setNewBooking(false); refreshAll(); setOpen(b._id); }} />
    </>
  );
};

const MovementList: React.FC<{ title: string; empty: string; items: Booking[]; loading: boolean; error: string | null; onRetry: () => void; onOpen: (id: string) => void; action: (b: Booking) => React.ReactNode }> = ({ title, empty, items, loading, error, onRetry, onOpen, action }) => (
  <Card padded={false}>
    <div className="flex items-center justify-between px-6 pb-3 pt-5">
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <span className="rounded-full bg-ivory-100 px-2.5 py-0.5 text-xs font-medium tabular-nums text-charcoal-600">{items.length}</span>
    </div>
    {loading ? <div className="space-y-2 px-6 pb-6">{[0, 1, 2].map(i => <Skeleton key={i} className="h-14" />)}</div>
      : error ? <ErrorState message={error} onRetry={onRetry} />
      : items.length === 0 ? <EmptyState title={empty} />
      : (
        <ul className="divide-y divide-ivory-100 border-t border-ivory-100">
          {items.map(b => (
            <li key={b._id} className="flex items-center gap-3 px-6 py-3">
              <button type="button" onClick={() => onOpen(b._id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <Avatar name={b.guestName} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-charcoal-900 hover:text-forest-700">{b.guestName}</span>
                  <span className="block truncate text-xs text-charcoal-400">{b.roomNumber ? `Room ${b.roomNumber}` : 'No room yet'} · {b.roomType} · {pluralize(b.nights || 0, 'night')}</span>
                </span>
              </button>
              <StatusBadge status={b.status} className="hidden sm:inline-flex" />
              {action(b)}
            </li>
          ))}
        </ul>
      )}
  </Card>
);

const AttentionRow: React.FC<{ icon: React.ReactNode; label: string; value?: number; onClick: () => void }> = ({ icon, label, value, onClick }) => (
  <li>
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-3 text-left hover:text-forest-700">
      <span className="text-brass-500">{icon}</span>
      <span className="flex-1 text-charcoal-700">{label}</span>
      <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums', value ? 'bg-amber-50 text-amber-600' : 'bg-ivory-100 text-charcoal-400')}>{value ?? '–'}</span>
    </button>
  </li>
);

export default DashboardPage;
