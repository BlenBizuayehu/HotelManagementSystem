// Everything the front desk does with one reservation: confirm, assign a room, check in,
// post charges, take payments, check out, print the invoice, cancel or delete.
import React, { useEffect, useState } from 'react';
import { api, qs } from '../../lib/api';
import { dayOf, formatDateTime, formatDayName, formatMoney, pluralize, todayIso } from '../../lib/format';
import type { Booking, Invoice, Room } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';
import { useIsSample } from '../../lib/demo';
import { IconCard, IconDoorIn, IconDoorOut, IconMail, IconPhone, IconPrinter, IconTrash } from '../icons';
import { Button, ConfirmDialog, DetailRow, Drawer, ErrorState, Field, Input, LoadingRows, Modal, Notice, Select, Skeleton, StatusBadge, Textarea } from '../ui';

const CHARGE_TYPES = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'minibar', label: 'Minibar' },
  { value: 'parking', label: 'Parking' },
  { value: 'other', label: 'Other' },
  { value: 'service', label: 'Service (itemised)' },
];
const METHODS = ['Card', 'Cash', 'Online', 'Corporate Account'];

const paidOf = (b: Booking) => (b.payments || []).reduce((s, p) => s + p.amount, 0);
const balanceOf = (b: Booking) => Math.round((b.totalAmount - paidOf(b)) * 100) / 100;
const roomLabel = (b: Booking) => {
  const room = b.roomId && typeof b.roomId === 'object' ? b.roomId : null;
  return b.roomNumber ? `${b.roomNumber} · ${room?.name || b.itemName}` : 'Not assigned';
};

export const BookingDrawer: React.FC<{ bookingId: string | null; onClose: () => void; onChanged?: () => void }> = ({ bookingId, onClose, onChanged }) => {
  const { data: booking, loading, error, reload, setData } = useApi<Booking>(bookingId ? `/bookings/${bookingId}` : null);
  const { can } = useApp();
  const isSample = useIsSample();
  const { busy, run } = useAction();
  const [confirm, setConfirm] = useState<null | 'Cancelled' | 'No Show' | 'delete' | 'Checked Out'>(null);
  const [reason, setReason] = useState('');
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  useEffect(() => { setConfirm(null); setReason(''); setInvoiceOpen(false); }, [bookingId]);

  // Show the server's answer at once, then reload the populated record and refresh the list behind.
  const updated = (b?: Booking) => { if (b) { setData(b); reload(); onChanged?.(); } };

  const setStatus = async (status: string, extra: Record<string, unknown> = {}, success?: string) => {
    const result = await run(status, () => api.patch<Booking>(`/bookings/${bookingId}/status`, { status, ...extra }), success);
    updated(result);
    setConfirm(null);
  };

  const remove = async () => {
    const ok = await run('delete', () => api.del(`/bookings/${bookingId}`), 'Reservation deleted.');
    if (ok) { onChanged?.(); onClose(); }
    setConfirm(null);
  };

  const today = todayIso();
  const arrivalDay = booking ? dayOf(booking.checkIn) : '';
  const canArrive = booking ? arrivalDay <= today : false;
  const sample = isSample(booking);

  return (
    <>
      <Drawer open={Boolean(bookingId)} onClose={onClose}
        title={booking ? booking.guestName : loading ? <Skeleton className="h-7 w-48" /> : 'Reservation'}
        subtitle={booking && <span className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs">{booking.bookingReference}</span><StatusBadge status={booking.status} /><StatusBadge status={booking.paymentStatus} /></span>}
        footer={booking && (sample ? (
          <Button variant="secondary" icon={<IconPrinter className="h-4 w-4" />} onClick={() => setInvoiceOpen(true)}>Invoice</Button>
        ) : (
          <>
            {booking.status === 'Pending' && <Button loading={busy === 'Confirmed'} onClick={() => setStatus('Confirmed', {}, 'Reservation confirmed.')}>Confirm reservation</Button>}
            {booking.status === 'Confirmed' && (
              <Button loading={busy === 'Checked In'} disabled={!canArrive || !booking.roomNumber} icon={<IconDoorIn className="h-4 w-4" />}
                title={!canArrive ? `Arrival is ${formatDayName(booking.checkIn)}` : !booking.roomNumber ? 'Assign a room first' : undefined}
                onClick={() => setStatus('Checked In', {}, `${booking.guestName} is checked in.`)}>Check in</Button>
            )}
            {booking.status === 'Checked In' && <Button icon={<IconDoorOut className="h-4 w-4" />} onClick={() => setConfirm('Checked Out')}>Check out</Button>}
            <Button variant="secondary" icon={<IconPrinter className="h-4 w-4" />} onClick={() => setInvoiceOpen(true)}>Invoice</Button>
            <span className="flex-1" />
            {['Pending', 'Confirmed'].includes(booking.status) && <Button variant="ghost" onClick={() => setConfirm('Cancelled')}>Cancel</Button>}
            {booking.status === 'Confirmed' && canArrive && <Button variant="ghost" onClick={() => setConfirm('No Show')}>No-show</Button>}
            {can('Admin', 'Manager') && booking.status !== 'Checked In' && <Button variant="ghost" aria-label="Delete reservation" onClick={() => setConfirm('delete')} icon={<IconTrash className="h-4 w-4" />} />}
          </>
        ))}>
        {loading && !booking ? <LoadingRows rows={6} /> : error ? <ErrorState message={error} onRetry={reload} /> : booking && (
          <div className="space-y-6">
            {sample && <Notice>This is a <strong className="font-medium">sample reservation</strong>, protected in the demo. Your own starter bookings (Amara, Lucas and Priya) and any reservation you create can be confirmed, checked in, billed and checked out.</Notice>}
            {booking.status === 'Confirmed' && !canArrive && <Notice>Arrives {formatDayName(booking.checkIn)}. Check-in opens on the arrival date.</Notice>}
            {booking.status === 'Confirmed' && canArrive && !booking.roomNumber && <Notice tone="warning">Assign a room below to check this guest in.</Notice>}
            {booking.status === 'Checked In' && dayOf(booking.checkOut) <= today && <Notice tone="warning">Due to depart today. Settle the balance and check out.</Notice>}

            <section className="rounded-2xl border border-ivory-200 bg-white p-5">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div><p className="text-[11px] uppercase tracking-wider text-charcoal-400">Arrive</p><p className="mt-1 font-display text-xl font-semibold">{formatDayName(booking.checkIn)}</p></div>
                <div className="border-x border-ivory-200"><p className="text-[11px] uppercase tracking-wider text-charcoal-400">Nights</p><p className="mt-1 font-display text-xl font-semibold">{booking.nights}</p></div>
                <div><p className="text-[11px] uppercase tracking-wider text-charcoal-400">Depart</p><p className="mt-1 font-display text-xl font-semibold">{formatDayName(booking.checkOut)}</p></div>
              </div>
              <div className="mt-4 divide-y divide-ivory-100 border-t border-ivory-100 pt-2">
                <DetailRow label="Room">{roomLabel(booking)}</DetailRow>
                <DetailRow label="Room type">{booking.roomType || '—'}</DetailRow>
                <DetailRow label="Guests">{pluralize(booking.numberOfGuests, 'guest')}</DetailRow>
                <DetailRow label="Source">{booking.bookingSource}</DetailRow>
                {booking.checkInTime && <DetailRow label="Checked in">{formatDateTime(booking.checkInTime)}</DetailRow>}
                {booking.checkOutTime && <DetailRow label="Checked out">{formatDateTime(booking.checkOutTime)}</DetailRow>}
                {booking.cancellationReason && <DetailRow label="Reason">{booking.cancellationReason}</DetailRow>}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-ivory-100 pt-3 text-sm text-charcoal-600">
                <a className="inline-flex items-center gap-1.5 hover:text-forest-700" href={`mailto:${booking.guestEmail}`}><IconMail className="h-4 w-4 text-charcoal-400" />{booking.guestEmail}</a>
                <a className="inline-flex items-center gap-1.5 hover:text-forest-700" href={`tel:${booking.guestPhone}`}><IconPhone className="h-4 w-4 text-charcoal-400" />{booking.guestPhone}</a>
              </div>
              {booking.specialRequests && <p className="mt-3 rounded-xl bg-ivory-100/70 px-4 py-3 text-sm italic text-charcoal-600">“{booking.specialRequests}”</p>}
            </section>

            {!sample && ['Pending', 'Confirmed', 'Checked In'].includes(booking.status) && <RoomAssigner booking={booking} onAssigned={updated} />}
            <Folio booking={booking} onChanged={updated} readOnly={sample} />
          </div>
        )}
      </Drawer>

      {booking && (
        <>
          <ConfirmDialog open={confirm === 'Cancelled'} title="Cancel this reservation?" danger confirmLabel="Cancel reservation" busy={busy === 'Cancelled'}
            onCancel={() => setConfirm(null)} onConfirm={() => setStatus('Cancelled', { cancellationReason: reason, cancelledBy: 'Guest' }, 'Reservation cancelled.')}
            message={<div className="space-y-3"><p>The room is released for {formatDayName(booking.checkIn)} – {formatDayName(booking.checkOut)}.</p><Field label="Reason" optional><Textarea rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="Change of plans, duplicate booking…" /></Field></div>} />
          <ConfirmDialog open={confirm === 'No Show'} title="Mark as no-show?" danger confirmLabel="Mark no-show" busy={busy === 'No Show'}
            onCancel={() => setConfirm(null)} onConfirm={() => setStatus('No Show', {}, 'Marked as no-show.')} message="The guest did not arrive. The room is released for the rest of the stay." />
          <ConfirmDialog open={confirm === 'Checked Out'} title={`Check out ${booking.guestName}?`} confirmLabel="Check out" busy={busy === 'Checked Out'}
            onCancel={() => setConfirm(null)} onConfirm={() => setStatus('Checked Out', {}, `${booking.guestName} has checked out. Housekeeping has been notified.`)}
            message={balanceOf(booking) > 0
              ? <Notice tone="warning">There is an open balance of <strong>{formatMoney(balanceOf(booking), true)}</strong>. Record the payment first, or check out and settle later.</Notice>
              : <p>The folio is settled. Room {booking.roomNumber} will be sent to housekeeping for a checkout clean, and loyalty points are added to the guest profile.</p>} />
          <ConfirmDialog open={confirm === 'delete'} title="Delete this reservation?" danger confirmLabel="Delete permanently" busy={busy === 'delete'}
            onCancel={() => setConfirm(null)} onConfirm={remove} message="This removes the reservation and its folio. Cancelling keeps a record instead." />
          {invoiceOpen && <InvoiceModal bookingId={booking._id} onClose={() => setInvoiceOpen(false)} />}
        </>
      )}
    </>
  );
};

const RoomAssigner: React.FC<{ booking: Booking; onAssigned: (b?: Booking) => void }> = ({ booking, onAssigned }) => {
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [roomId, setRoomId] = useState('');
  const { busy, run } = useAction();

  useEffect(() => {
    let cancelled = false;
    const params = qs({ checkInDate: dayOf(booking.checkIn), checkOutDate: dayOf(booking.checkOut), guests: booking.numberOfGuests });
    // Free rooms for the stay; for stays already under way, fall back to every open room (the server re-checks conflicts).
    api.get<Room[]>(`/rooms/available${params}`)
      .catch(() => api.get<Room[]>('/rooms').then(list => list.filter(r => r.isBookable !== false && r.capacity >= booking.numberOfGuests)))
      .then(list => { if (!cancelled) setRooms(list.filter(r => r.roomNumber !== booking.roomNumber)); })
      .catch(() => { if (!cancelled) setRooms([]); });
    return () => { cancelled = true; };
  }, [booking._id, booking.roomNumber, booking.checkIn, booking.checkOut, booking.numberOfGuests]);

  const assign = async () => {
    const result = await run('assign', () => api.patch<Booking>(`/bookings/${booking._id}/assign-room`, { roomId }), booking.roomNumber ? 'Room changed. The rate is unchanged.' : 'Room assigned.');
    if (result) { setRoomId(''); onAssigned(result); }
  };

  return (
    <section className="rounded-2xl border border-ivory-200 bg-white p-5">
      <h3 className="font-display text-lg font-semibold">{booking.roomNumber ? 'Move or upgrade' : 'Assign a room'}</h3>
      <p className="mt-0.5 text-xs text-charcoal-400">{booking.roomNumber ? 'The guest keeps the booked rate.' : 'Rooms free for the whole stay and large enough for the party.'}</p>
      <div className="mt-3 flex gap-2">
        <Select value={roomId} onChange={e => setRoomId(e.target.value)} disabled={!rooms} aria-label="Room">
          <option value="">{rooms ? (rooms.length ? 'Choose a room…' : 'No other rooms free for these dates') : 'Loading rooms…'}</option>
          {(rooms || []).map(r => <option key={r._id} value={r._id}>{r.roomNumber} · {r.name} · sleeps {r.capacity}</option>)}
        </Select>
        <Button variant="secondary" disabled={!roomId} loading={busy === 'assign'} onClick={assign}>{booking.roomNumber ? 'Move' : 'Assign'}</Button>
      </div>
    </section>
  );
};

const Folio: React.FC<{ booking: Booking; onChanged: (b?: Booking) => void; readOnly?: boolean }> = ({ booking, onChanged, readOnly }) => {
  const { busy, run } = useAction();
  const balance = balanceOf(booking);
  const [charge, setCharge] = useState({ chargeType: 'restaurant', amount: '', serviceName: '', quantity: '1', unitPrice: '' });
  const [payment, setPayment] = useState({ amount: '', method: 'Card', reference: '' });
  const canCharge = !readOnly && ['Confirmed', 'Checked In'].includes(booking.status);
  const canPay = !readOnly && !['Cancelled', 'No Show'].includes(booking.status) && balance > 0;

  const lines: Array<[string, number]> = [
    [`Room · ${pluralize(booking.nights || 0, 'night')} × ${formatMoney(booking.basePricePerNight, true)}`, booking.totalRoomCost],
    ...((booking.additionalServices || []).map(s => [`${s.serviceName} × ${s.quantity}`, s.totalPrice] as [string, number])),
    ...([['Restaurant', booking.restaurantCharges], ['Minibar', booking.minibarCharges], ['Parking', booking.parkingCharges], ['Other charges', booking.otherCharges]] as Array<[string, number | undefined]>)
      .filter(([, v]) => (v || 0) > 0).map(([k, v]) => [k, v || 0] as [string, number]),
    [`Tax (${Math.round((booking.taxRate || 0) * 100)}%)`, booking.taxAmount],
  ];

  const addCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = charge.chargeType === 'service'
      ? { serviceName: charge.serviceName, quantity: Number(charge.quantity), unitPrice: Number(charge.unitPrice) }
      : { chargeType: charge.chargeType, amount: Number(charge.amount) };
    const result = await run('charge', () => api.post<Booking>(`/bookings/${booking._id}/service-charge`, body), 'Charge posted to the folio.');
    if (result) { setCharge(c => ({ ...c, amount: '', serviceName: '', unitPrice: '', quantity: '1' })); onChanged(result); }
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = payment.amount ? Number(payment.amount) : balance;
    const result = await run('pay', () => api.post<Booking>(`/bookings/${booking._id}/payments`, { amount, method: payment.method, reference: payment.reference }), `${formatMoney(amount, true)} received.`);
    if (result) { setPayment({ amount: '', method: payment.method, reference: '' }); onChanged(result); }
  };

  return (
    <section className="rounded-2xl border border-ivory-200 bg-white p-5">
      <h3 className="font-display text-lg font-semibold">Folio</h3>
      <dl className="mt-3 space-y-1.5 text-sm">
        {lines.map(([label, value], i) => <div key={i} className="flex justify-between gap-4 text-charcoal-600"><dt>{label}</dt><dd className="tabular-nums">{formatMoney(value, true)}</dd></div>)}
        <div className="flex justify-between border-t border-ivory-200 pt-2 font-semibold text-charcoal-900"><dt>Total</dt><dd className="tabular-nums">{formatMoney(booking.totalAmount, true)}</dd></div>
        {(booking.payments || []).map((p, i) => (
          <div key={p._id || i} className="flex justify-between gap-4 text-forest-700"><dt>Paid · {p.method}{p.reference ? ` · ${p.reference}` : ''} · {formatDateTime(p.paidAt)}</dt><dd className="tabular-nums">−{formatMoney(p.amount, true)}</dd></div>
        ))}
        <div className={`flex justify-between rounded-lg px-3 py-2 font-semibold ${balance > 0 ? 'bg-amber-50 text-amber-600' : 'bg-forest-50 text-forest-700'}`}><dt>Balance due</dt><dd className="tabular-nums">{formatMoney(Math.max(0, balance), true)}</dd></div>
      </dl>

      {canPay && (
        <form onSubmit={pay} className="mt-5 border-t border-ivory-100 pt-4">
          <p className="label flex items-center gap-1.5"><IconCard className="h-4 w-4" /> Take a payment</p>
          <div className="grid grid-cols-[1fr_1fr] gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <Input type="number" min="0.01" step="0.01" max={balance} placeholder={`${balance.toFixed(2)} (full)`} value={payment.amount} onChange={e => setPayment(p => ({ ...p, amount: e.target.value }))} aria-label="Amount" />
            <Select value={payment.method} onChange={e => setPayment(p => ({ ...p, method: e.target.value }))} aria-label="Method">{METHODS.map(m => <option key={m}>{m}</option>)}</Select>
            <Input placeholder="Reference" maxLength={80} value={payment.reference} onChange={e => setPayment(p => ({ ...p, reference: e.target.value }))} aria-label="Reference" />
            <Button type="submit" loading={busy === 'pay'}>Record</Button>
          </div>
        </form>
      )}

      {canCharge && (
        <form onSubmit={addCharge} className="mt-5 border-t border-ivory-100 pt-4">
          <p className="label">Post a charge</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Select value={charge.chargeType} onChange={e => setCharge(c => ({ ...c, chargeType: e.target.value }))} aria-label="Charge type">{CHARGE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>
            {charge.chargeType === 'service'
              ? <Input required placeholder="Description" maxLength={100} value={charge.serviceName} onChange={e => setCharge(c => ({ ...c, serviceName: e.target.value }))} aria-label="Description" />
              : <Input required type="number" min="0.01" max="10000" step="0.01" placeholder="Amount" value={charge.amount} onChange={e => setCharge(c => ({ ...c, amount: e.target.value }))} aria-label="Amount" />}
            {charge.chargeType === 'service' && (
              <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-1 sm:col-start-1 sm:row-start-2">
                <Input type="number" min="1" max="50" value={charge.quantity} onChange={e => setCharge(c => ({ ...c, quantity: e.target.value }))} aria-label="Quantity" />
                <Input required type="number" min="0" max="10000" step="0.01" placeholder="Unit price" value={charge.unitPrice} onChange={e => setCharge(c => ({ ...c, unitPrice: e.target.value }))} aria-label="Unit price" />
              </div>
            )}
            <Button type="submit" variant="secondary" loading={busy === 'charge'} className="col-span-2 sm:col-span-1">Post</Button>
          </div>
        </form>
      )}
    </section>
  );
};

export const InvoiceModal: React.FC<{ bookingId: string; onClose: () => void }> = ({ bookingId, onClose }) => {
  const { data: inv, loading, error, reload } = useApi<Invoice>(`/bookings/${bookingId}/invoice`);
  return (
    <Modal open onClose={onClose} title={inv?.isProforma ? 'Pro-forma invoice' : 'Invoice'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button><Button icon={<IconPrinter className="h-4 w-4" />} disabled={!inv} onClick={() => window.print()}>Print</Button></>}>
      {loading ? <LoadingRows rows={6} /> : error ? <ErrorState message={error} onRetry={reload} /> : inv && (
        <div className="print-area text-sm text-charcoal-700">
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-ivory-200 pb-6">
            <div>
              <p className="font-display text-3xl font-semibold text-forest-900">The Elysian</p>
              <p className="mt-1 text-xs text-charcoal-400">Bole Road, Addis Ababa · stay@elysian.example</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-base font-medium text-charcoal-900">{inv.invoiceNumber}</p>
              <p className="text-xs text-charcoal-400">Booking {inv.bookingReference}</p>
              <p className="text-xs text-charcoal-400">Issued {formatDayName(inv.generatedAt)}</p>
            </div>
          </div>
          <div className="grid gap-6 py-6 sm:grid-cols-2">
            <div><p className="label">Billed to</p><p className="font-medium text-charcoal-900">{inv.guestName}</p><p>{inv.guestEmail}</p><p>{inv.guestPhone}</p></div>
            <div className="sm:text-right"><p className="label">Stay</p><p>{formatDayName(inv.checkIn)} – {formatDayName(inv.checkOut)}</p><p>{pluralize(inv.nights, 'night')}{inv.roomNumber ? ` · Room ${inv.roomNumber}` : ''}</p><p className="mt-1"><StatusBadge status={inv.paymentStatus} /></p></div>
          </div>
          <table className="w-full">
            <thead><tr className="border-b border-ivory-200 text-left text-[11px] uppercase tracking-wider text-charcoal-400"><th className="py-2">Description</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit</th><th className="py-2 text-right">Amount</th></tr></thead>
            <tbody className="divide-y divide-ivory-100">
              {inv.items.map((item, i) => <tr key={i}><td className="py-2.5">{item.description}</td><td className="py-2.5 text-right tabular-nums">{item.quantity}</td><td className="py-2.5 text-right tabular-nums">{formatMoney(item.unitPrice, true)}</td><td className="py-2.5 text-right tabular-nums">{formatMoney(item.total, true)}</td></tr>)}
            </tbody>
          </table>
          <dl className="ml-auto mt-4 w-full max-w-xs space-y-1.5">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatMoney(inv.subtotal, true)}</dd></div>
            {inv.discounts > 0 && <div className="flex justify-between"><dt>Discounts</dt><dd className="tabular-nums">−{formatMoney(inv.discounts, true)}</dd></div>}
            <div className="flex justify-between"><dt>Tax ({Math.round(inv.taxRate * 100)}%)</dt><dd className="tabular-nums">{formatMoney(inv.tax, true)}</dd></div>
            <div className="flex justify-between border-t border-ivory-200 pt-2 text-base font-semibold text-charcoal-900"><dt>Total</dt><dd className="tabular-nums">{formatMoney(inv.total, true)}</dd></div>
            <div className="flex justify-between text-forest-700"><dt>Paid</dt><dd className="tabular-nums">{formatMoney(inv.amountPaid, true)}</dd></div>
            <div className="flex justify-between font-semibold"><dt>Balance due</dt><dd className="tabular-nums">{formatMoney(Math.max(0, inv.balanceDue), true)}</dd></div>
          </dl>
          <p className="mt-8 border-t border-ivory-200 pt-4 text-center text-xs text-charcoal-400">Thank you for staying with us.</p>
        </div>
      )}
    </Modal>
  );
};
