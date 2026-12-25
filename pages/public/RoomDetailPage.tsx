import React, { useEffect, useState } from 'react';
import { IconArrowLeft, IconArrowRight, IconCheck, IconUsers } from '../../components/icons';
import { FALLBACK_ROOM_IMAGE } from '../../components/site/RoomCard';
import { PublicLayout } from '../../components/site/SiteChrome';
import { defaultStay, validateStay, type Stay } from '../../components/site/StayPicker';
import { Button, ErrorState, Field, Input, Notice, Skeleton, Spinner, Textarea } from '../../components/ui';
import { api, qs } from '../../lib/api';
import { addDaysIso, formatDayName, formatMoney, nightsBetween, pluralize, todayIso } from '../../lib/format';
import { href, navigate, useRoute } from '../../lib/router';
import type { Booking, Room } from '../../lib/types';
import { useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

const TAX_RATE = 0.1;

type Quote = { status: 'idle' } | { status: 'checking' } | { status: 'available'; total: number; nights: number } | { status: 'unavailable'; reason: string } | { status: 'error'; reason: string };

const RoomDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const { query } = useRoute();
  const { data: room, loading, error, reload } = useApi<Room>(`/rooms/${id}`);
  const [image, setImage] = useState(0);
  const [stay, setStay] = useState<Stay>(() => ({
    ...defaultStay(),
    ...(query.get('in') ? { checkIn: query.get('in')! } : {}),
    ...(query.get('out') ? { checkOut: query.get('out')! } : {}),
    ...(query.get('guests') ? { guests: Number(query.get('guests')) || 2 } : {}),
  }));
  const [quote, setQuote] = useState<Quote>({ status: 'idle' });
  const [form, setForm] = useState({ guestName: '', guestEmail: '', guestPhone: '', specialRequests: '' });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  // Live quote whenever the dates or party size change.
  useEffect(() => {
    if (!room) return;
    const problem = validateStay(stay);
    if (problem) { setQuote({ status: 'unavailable', reason: problem }); return; }
    if (stay.guests > room.capacity) { setQuote({ status: 'unavailable', reason: `${room.name} sleeps up to ${room.capacity} guests.` }); return; }
    let cancelled = false;
    setQuote({ status: 'checking' });
    api.get<Room[]>(`/rooms/available${qs({ checkInDate: stay.checkIn, checkOutDate: stay.checkOut, guests: stay.guests })}`)
      .then(list => {
        if (cancelled) return;
        const match = list.find(r => r._id === room._id);
        setQuote(match && match.stayTotal !== undefined
          ? { status: 'available', total: match.stayTotal, nights: match.nights || nightsBetween(stay.checkIn, stay.checkOut) }
          : { status: 'unavailable', reason: 'This room is already reserved for some of those nights. Try other dates or see the rooms that are free.' });
      })
      .catch(err => { if (!cancelled) setQuote({ status: 'error', reason: (err as Error).message }); });
    return () => { cancelled = true; };
  }, [room, stay]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room || quote.status !== 'available') return;
    setSubmitting(true);
    setFormError(null);
    try {
      const booking = await api.post<Booking>('/bookings', {
        roomId: room._id,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        numberOfGuests: stay.guests,
        ...form,
      });
      setConfirmed(booking);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <PublicLayout><div className="mx-auto max-w-7xl px-5 py-12 sm:px-8"><Skeleton className="aspect-[21/9] w-full rounded-3xl" /><Skeleton className="mt-8 h-10 w-1/2" /><Skeleton className="mt-4 h-24 w-2/3" /></div></PublicLayout>;
  }
  if (error || !room) {
    return <PublicLayout><div className="mx-auto max-w-3xl px-5 py-20"><ErrorState message={error || 'Room not found.'} onRetry={reload} /><div className="text-center"><a className="text-sm text-forest-700" href={href('/rooms')}>Back to all rooms</a></div></div></PublicLayout>;
  }

  if (confirmed) return <PublicLayout><Confirmation booking={confirmed} room={room} /></PublicLayout>;

  const images = room.imageUrls?.length ? room.imageUrls : [FALLBACK_ROOM_IMAGE];
  const tax = quote.status === 'available' ? Math.round(quote.total * TAX_RATE * 100) / 100 : 0;
  const setField = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-5 pt-8 sm:px-8">
        <a href={href('/rooms')} className="inline-flex items-center gap-2 text-sm text-charcoal-500 hover:text-charcoal-900"><IconArrowLeft className="h-4 w-4" /> All rooms</a>
        <div className="mt-6 grid gap-3 md:grid-cols-[2fr_1fr]">
          <div className="aspect-[16/10] overflow-hidden rounded-3xl bg-ivory-200 md:aspect-auto md:h-[520px]">
            <img src={images[image]} alt={room.name} className="h-full w-full object-cover" />
          </div>
          <div className="hidden grid-rows-2 gap-3 md:grid">
            {[1, 2].map(i => {
              const src = images[(image + i) % images.length];
              return (
                <button key={i} type="button" onClick={() => setImage((image + i) % images.length)} className="overflow-hidden rounded-3xl bg-ivory-200" aria-label="Show next photo">
                  <img src={src} alt="" className="h-full w-full object-cover opacity-90 transition hover:opacity-100" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_420px]">
        <div>
          <p className="eyebrow">{room.roomType}{room.floor ? ` · Floor ${room.floor}` : ''}</p>
          <h1 className="mt-3 font-display text-5xl font-medium leading-tight">{room.name}</h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-charcoal-500">
            <span className="inline-flex items-center gap-2"><IconUsers className="h-4 w-4 text-brass-500" />Sleeps {room.capacity}</span>
            {room.bedType && <span>{room.bedType} bed</span>}
            {room.view && <span>{room.view}</span>}
            <span>From {formatMoney(room.basePricePerNight)} per night</span>
          </div>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-charcoal-600">{room.description}</p>

          {room.amenities?.length > 0 && (
            <div className="mt-12 border-t border-ivory-300 pt-10">
              <h2 className="font-display text-3xl font-medium">In the room</h2>
              <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {room.amenities.map(a => <li key={a} className="flex items-center gap-3 text-sm text-charcoal-700"><IconCheck className="h-4 w-4 text-forest-600" />{a}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-12 grid gap-6 border-t border-ivory-300 pt-10 sm:grid-cols-3">
            {[['Check-in', 'From 15:00'], ['Check-out', 'Until 11:00'], ['Cancellation', 'Free until 48 h before arrival']].map(([k, v]) => (
              <div key={k}><p className="eyebrow">{k}</p><p className="mt-2 text-sm text-charcoal-700">{v}</p></div>
            ))}
          </div>
        </div>

        {/* Booking panel */}
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <form onSubmit={submit} className="rounded-3xl border border-ivory-200 bg-white p-6 shadow-lift sm:p-7">
            <p className="font-display text-3xl font-semibold">{formatMoney(room.basePricePerNight)}<span className="ml-1.5 font-sans text-sm font-normal text-charcoal-400">/ night, weekdays</span></p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <Field label="Arrival"><Input type="date" min={todayIso()} value={stay.checkIn} onChange={e => { const v = e.target.value; setStay(s => ({ ...s, checkIn: v, checkOut: s.checkOut <= v ? addDaysIso(v, 1) : s.checkOut })); }} required /></Field>
              <Field label="Departure"><Input type="date" min={addDaysIso(stay.checkIn || todayIso(), 1)} value={stay.checkOut} onChange={e => setStay(s => ({ ...s, checkOut: e.target.value }))} required /></Field>
              <Field label="Guests" className="col-span-2">
                <select className="field" value={stay.guests} onChange={e => setStay(s => ({ ...s, guests: Number(e.target.value) }))}>
                  {Array.from({ length: Math.max(room.capacity, 1) }, (_, i) => i + 1).map(n => <option key={n} value={n}>{pluralize(n, 'guest')}</option>)}
                </select>
              </Field>
            </div>

            <div className="mt-5 rounded-2xl bg-ivory-100/70 p-4 text-sm" aria-live="polite">
              {quote.status === 'checking' && <p className="flex items-center gap-2 text-charcoal-500"><Spinner className="h-4 w-4" /> Checking availability…</p>}
              {(quote.status === 'unavailable' || quote.status === 'error') && (
                <div>
                  <p className="text-clay-600">{quote.reason}</p>
                  {quote.status === 'unavailable' && <a className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-forest-700" href={href(`/rooms?in=${stay.checkIn}&out=${stay.checkOut}&guests=${stay.guests}`)}>See rooms free on these dates <IconArrowRight className="h-3.5 w-3.5" /></a>}
                </div>
              )}
              {quote.status === 'available' && (
                <dl className="space-y-1.5">
                  <div className="flex justify-between text-charcoal-600"><dt>{formatDayName(stay.checkIn)} → {formatDayName(stay.checkOut)}</dt><dd /></div>
                  <div className="flex justify-between text-charcoal-600"><dt>{pluralize(quote.nights, 'night')}</dt><dd className="tabular-nums">{formatMoney(quote.total, true)}</dd></div>
                  <div className="flex justify-between text-charcoal-600"><dt>Tax (10%)</dt><dd className="tabular-nums">{formatMoney(tax, true)}</dd></div>
                  <div className="flex justify-between border-t border-ivory-300 pt-2 font-semibold text-charcoal-900"><dt>Total</dt><dd className="tabular-nums">{formatMoney(quote.total + tax, true)}</dd></div>
                </dl>
              )}
            </div>

            {quote.status === 'available' && (
              <div className="mt-6 space-y-4 animate-fade-up">
                <p className="eyebrow">Your details</p>
                <Field label="Full name"><Input required maxLength={100} autoComplete="name" value={form.guestName} onChange={setField('guestName')} /></Field>
                <Field label="Email"><Input required type="email" maxLength={120} autoComplete="email" value={form.guestEmail} onChange={setField('guestEmail')} /></Field>
                <Field label="Phone"><Input required type="tel" minLength={6} maxLength={25} pattern="[\d\s\-\+\(\)]+" autoComplete="tel" placeholder="+251 91 234 5678" value={form.guestPhone} onChange={setField('guestPhone')} /></Field>
                <Field label="Requests" optional><Textarea rows={2} maxLength={500} placeholder="Arrival time, dietary needs, a cot for the little one…" value={form.specialRequests} onChange={setField('specialRequests')} /></Field>
                {formError && <Notice tone="warning">{formError}</Notice>}
                <Button type="submit" size="lg" className="w-full" loading={submitting}>Request reservation</Button>
                <p className="text-center text-xs text-charcoal-400">No payment now. The front desk confirms within the hour and settles the bill at check-out.</p>
              </div>
            )}
          </form>
        </aside>
      </div>
    </PublicLayout>
  );
};

const Confirmation: React.FC<{ booking: Booking; room: Room }> = ({ booking, room }) => {
  const { user, demoLogin, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const openDesk = async () => {
    setBusy(true);
    try {
      if (!user) await demoLogin();
      navigate(`/admin/reservations?open=${booking._id}`);
    } catch (err) { notify((err as Error).message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <div className="rounded-3xl border border-ivory-200 bg-white p-8 shadow-lift sm:p-12">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-50 text-forest-700"><IconCheck className="h-6 w-6" /></div>
        <p className="eyebrow mt-6">Reservation requested</p>
        <h1 className="mt-2 font-display text-4xl font-medium">Thank you, {booking.guestName.split(' ')[0]}.</h1>
        <p className="mt-3 text-charcoal-600">We are holding <strong className="font-medium">{room.name}</strong> for you. The front desk will confirm by email to {booking.guestEmail}.</p>
        <dl className="mt-8 grid gap-4 rounded-2xl bg-ivory-100/70 p-6 text-sm sm:grid-cols-2">
          <div><dt className="text-charcoal-400">Reference</dt><dd className="mt-1 font-mono text-base font-medium text-charcoal-900">{booking.bookingReference}</dd></div>
          <div><dt className="text-charcoal-400">Status</dt><dd className="mt-1 font-medium text-amber-600">{booking.status}</dd></div>
          <div><dt className="text-charcoal-400">Stay</dt><dd className="mt-1 font-medium">{formatDayName(booking.checkIn)} → {formatDayName(booking.checkOut)}</dd></div>
          <div><dt className="text-charcoal-400">Total incl. tax</dt><dd className="mt-1 font-medium">{formatMoney(booking.totalAmount, true)}</dd></div>
        </dl>
        <div className="mt-8 rounded-2xl border border-brass-100 bg-brass-50 p-6">
          <p className="font-display text-xl font-semibold">See the other side of this booking</p>
          <p className="mt-1 text-sm text-charcoal-600">Your reservation is now waiting at the front desk of your private demo workspace. Confirm it, assign a room, check the guest in and print the invoice.</p>
          <Button className="mt-4" onClick={openDesk} loading={busy} icon={<IconArrowRight className="h-4 w-4" />}>Open it at the front desk</Button>
        </div>
        <a href={href('/')} className="mt-8 inline-block text-sm text-charcoal-500 hover:text-charcoal-900">Back to the home page</a>
      </div>
    </div>
  );
};

export default RoomDetailPage;
