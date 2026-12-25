// Front-desk reservation: dates and party size, a free room with the live price, guest details.
import React, { useEffect, useState } from 'react';
import { api, qs } from '../../lib/api';
import { addDaysIso, formatMoney, nightsBetween, pluralize, todayIso } from '../../lib/format';
import type { Booking, Guest, Room } from '../../lib/types';
import { useApp } from '../../state/AppContext';
import { Button, Field, Input, Modal, Notice, Select, Spinner, Textarea, cx } from '../ui';

export const NewBookingModal: React.FC<{ open: boolean; onClose: () => void; onCreated: (b: Booking) => void; preset?: Partial<{ guest: Guest; roomId: string }> }> = ({ open, onClose, onCreated, preset }) => {
  const { notify } = useApp();
  const [stay, setStay] = useState({ checkIn: todayIso(), checkOut: addDaysIso(todayIso(), 2), guests: 2 });
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [roomId, setRoomId] = useState(preset?.roomId || '');
  const [guest, setGuest] = useState({ guestName: '', guestEmail: '', guestPhone: '', specialRequests: '' });
  const [source, setSource] = useState('Front Desk');
  const [confirmNow, setConfirmNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (preset?.guest) setGuest(g => ({ ...g, guestName: `${preset.guest!.firstName} ${preset.guest!.lastName}`.trim(), guestEmail: preset.guest!.email, guestPhone: preset.guest!.phone }));
  }, [open, preset?.guest]);

  useEffect(() => {
    if (!open) return;
    const nights = nightsBetween(stay.checkIn, stay.checkOut);
    if (!(nights >= 1 && nights <= 30)) { setRooms([]); setRoomsError('Choose a stay of 1 to 30 nights.'); return; }
    let cancelled = false;
    setRooms(null); setRoomsError(null);
    api.get<Room[]>(`/rooms/available${qs({ checkInDate: stay.checkIn, checkOutDate: stay.checkOut, guests: stay.guests })}`)
      .then(list => { if (!cancelled) { setRooms(list); if (!list.some(r => r._id === roomId)) setRoomId(preset?.roomId && list.some(r => r._id === preset.roomId) ? preset.roomId : ''); } })
      .catch(err => { if (!cancelled) { setRooms([]); setRoomsError((err as Error).message); } });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stay.checkIn, stay.checkOut, stay.guests]);

  const room = rooms?.find(r => r._id === roomId);
  const tax = room?.stayTotal ? Math.round(room.stayTotal * 0.1 * 100) / 100 : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId) { setError('Choose a room.'); return; }
    setBusy(true); setError(null);
    try {
      const booking = await api.post<Booking>('/bookings', { ...guest, roomId, checkIn: stay.checkIn, checkOut: stay.checkOut, numberOfGuests: stay.guests, bookingSource: source, status: confirmNow ? 'Confirmed' : 'Pending' });
      notify(`Reservation ${booking.bookingReference} created.`, 'success');
      onCreated(booking);
      setGuest({ guestName: '', guestEmail: '', guestPhone: '', specialRequests: '' });
      setRoomId('');
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  };

  const set = (k: keyof typeof guest) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setGuest(g => ({ ...g, [k]: e.target.value }));

  return (
    <Modal open={open} onClose={onClose} title="New reservation" description="Walk-in, phone or email booking." size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="new-booking" loading={busy} disabled={!roomId}>Create reservation</Button></>}>
      <form id="new-booking" onSubmit={submit} className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Arrival"><Input type="date" required min={addDaysIso(todayIso(), -1)} value={stay.checkIn} onChange={e => { const v = e.target.value; setStay(s => ({ ...s, checkIn: v, checkOut: s.checkOut <= v ? addDaysIso(v, 1) : s.checkOut })); }} /></Field>
          <Field label="Departure"><Input type="date" required min={addDaysIso(stay.checkIn, 1)} value={stay.checkOut} onChange={e => setStay(s => ({ ...s, checkOut: e.target.value }))} /></Field>
          <Field label="Guests"><Select value={stay.guests} onChange={e => setStay(s => ({ ...s, guests: Number(e.target.value) }))}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}</Select></Field>
        </div>

        <div>
          <p className="label">Room · {pluralize(Math.max(0, nightsBetween(stay.checkIn, stay.checkOut)), 'night')}</p>
          {rooms === null ? <p className="flex items-center gap-2 py-4 text-sm text-charcoal-500"><Spinner className="h-4 w-4" />Finding free rooms…</p>
            : roomsError ? <Notice tone="warning">{roomsError}</Notice>
            : rooms.length === 0 ? <Notice tone="warning">No room is free for the whole stay. Try different dates or fewer guests.</Notice>
            : (
              <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {rooms.map(r => (
                  <button key={r._id} type="button" onClick={() => setRoomId(r._id)}
                    className={cx('flex items-center justify-between rounded-xl border px-4 py-3 text-left transition', roomId === r._id ? 'border-forest-600 bg-forest-50 ring-1 ring-forest-600' : 'border-ivory-200 bg-white hover:border-charcoal-300')}>
                    <span><span className="block text-sm font-medium text-charcoal-900">{r.roomNumber} · {r.name}</span><span className="text-xs text-charcoal-400">{r.roomType} · sleeps {r.capacity}</span></span>
                    <span className="text-right text-sm font-medium tabular-nums text-charcoal-800">{formatMoney(r.stayTotal)}</span>
                  </button>
                ))}
              </div>
            )}
          {room && <p className="mt-2 text-xs text-charcoal-500">Total with 10% tax: <strong className="text-charcoal-800">{formatMoney((room.stayTotal || 0) + tax, true)}</strong></p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Guest name" className="sm:col-span-2"><Input required maxLength={100} value={guest.guestName} onChange={set('guestName')} /></Field>
          <Field label="Email"><Input required type="email" value={guest.guestEmail} onChange={set('guestEmail')} /></Field>
          <Field label="Phone"><Input required minLength={6} maxLength={25} pattern="[\d\s\-\+\(\)]+" value={guest.guestPhone} onChange={set('guestPhone')} /></Field>
          <Field label="Source"><Select value={source} onChange={e => setSource(e.target.value)}>{['Front Desk', 'Phone', 'Email', 'Corporate', 'OTA'].map(s => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Status"><Select value={confirmNow ? 'Confirmed' : 'Pending'} onChange={e => setConfirmNow(e.target.value === 'Confirmed')}><option>Confirmed</option><option>Pending</option></Select></Field>
          <Field label="Requests" optional className="sm:col-span-2"><Textarea rows={2} maxLength={500} value={guest.specialRequests} onChange={set('specialRequests')} /></Field>
        </div>
        {error && <Notice tone="warning">{error}</Notice>}
      </form>
    </Modal>
  );
};
