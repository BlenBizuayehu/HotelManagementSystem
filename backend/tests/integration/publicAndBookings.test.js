// Public website endpoints, reservations, the booking lifecycle and payments.
global.__persistData = true;
process.env.DEMO_MODE = 'true';

const crypto = require('crypto');
const Room = require('../../models/Room');
const Booking = require('../../models/Booking');
const { api, day, seed, loginAs, demoSession, auth } = require('../helpers');

const guest = { guestName: 'Ada Lovelace', guestEmail: 'ada@example.com', guestPhone: '+44 20 5555 0100' };

describe('Public website', () => {
  let admin;
  let room;

  beforeAll(async () => {
    await seed();
    admin = await loginAs('admin', 'Admin@12345');
    room = await Room.findOne({ roomNumber: '302' }); // free in the sample data for the next week
  });

  it('lists rooms without guest, booking or housekeeping details', async () => {
    const res = await api().get('/api/rooms');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(12);
    const sample = res.body[0];
    expect(sample.basePricePerNight).toBeGreaterThan(0);
    ['currentBooking', 'maintenanceRequests', 'housekeepingStatus', 'assignedHousekeeper', 'demoKey'].forEach(f => expect(sample[f]).toBeUndefined());
  });

  it('checks availability by date, not by the room\'s status today', async () => {
    // Room 201 is occupied now (until day +2) but free later.
    const now = await api().get(`/api/rooms/available?checkInDate=${day(0)}&checkOutDate=${day(1)}`);
    const later = await api().get(`/api/rooms/available?checkInDate=${day(20)}&checkOutDate=${day(22)}`);
    expect(now.body.some(r => r.roomNumber === '201')).toBe(false);
    expect(later.body.some(r => r.roomNumber === '201')).toBe(true);
    expect(later.body.some(r => r.roomNumber === '203')).toBe(false); // under maintenance
    expect(later.body[0].stayTotal).toBeGreaterThan(0);
  });

  it('rejects invalid dates', async () => {
    const backwards = await api().post('/api/bookings').send({ ...guest, roomId: room._id, checkIn: day(5), checkOut: day(4) });
    expect(backwards.status).toBe(400);
    const past = await api().post('/api/bookings').send({ ...guest, roomId: room._id, checkIn: day(-5), checkOut: day(-3) });
    expect(past.status).toBe(400);
    const tooMany = await api().post('/api/bookings').send({ ...guest, roomId: room._id, checkIn: day(1), checkOut: day(2), numberOfGuests: 9 });
    expect(tooMany.status).toBe(400);
  });

  it('ignores status, payment and discount fields sent by the public', async () => {
    const res = await api().post('/api/bookings').send({
      ...guest, roomId: room._id, checkIn: day(40), checkOut: day(42), numberOfGuests: 2,
      status: 'Checked In', paymentStatus: 'Paid', discountAmount: 5000, totalAmount: 1, depositAmount: 9999,
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('Pending');
    expect(res.body.paymentStatus).toBe('Pending');
    expect(res.body.discountAmount).toBe(0);
    expect(res.body.depositAmount).toBe(0);
    expect(res.body.totalAmount).toBeGreaterThan(room.basePricePerNight * 2);
    // The room's own status was not changed by a website booking.
    expect((await Room.findById(room._id)).status).toBe('Available');
  });

  it('prevents double booking and allows several pending bookings', async () => {
    // One visitor (one sandbox) making three bookings.
    const visitor = crypto.randomBytes(16).toString('hex');
    const post = (body) => api().post('/api/bookings').set('X-Demo-Sandbox', visitor).send(body);
    const first = await post({ ...guest, roomId: room._id, checkIn: day(50), checkOut: day(52) });
    const clash = await post({ ...guest, roomId: room._id, checkIn: day(51), checkOut: day(53) });
    const another = await post({ ...guest, roomId: room._id, checkIn: day(60), checkOut: day(61) });
    expect(first.status).toBe(201);
    expect(clash.status).toBe(409);
    expect(another.status).toBe(201); // second Pending booking: no duplicate-null invoice error
  });

  it('keeps website bookings in the visitor\'s sandbox and hands them to the demo login', async () => {
    const sandboxId = crypto.randomBytes(16).toString('hex');
    const booked = await api().post('/api/bookings').set('X-Demo-Sandbox', sandboxId)
      .send({ ...guest, guestEmail: 'grace@example.com', roomId: room._id, checkIn: day(70), checkOut: day(72) });
    expect(booked.status).toBe(201);
    expect((await Booking.findById(booked.body._id).setOptions({ allSandboxes: true })).demoSessionId).toBe(sandboxId);

    const same = await demoSession(sandboxId);
    const other = await demoSession();
    const mine = await api().get('/api/bookings').set(auth(same));
    const theirs = await api().get('/api/bookings').set(auth(other));
    expect(mine.body.some(b => b._id === booked.body._id)).toBe(true);
    expect(theirs.body.some(b => b._id === booked.body._id)).toBe(false);
  });

  it('cannot escape the sandbox with a forged or expired bearer token', async () => {
    const forged = await api().post('/api/bookings').set('Authorization', 'Bearer not-a-real-token')
      .send({ ...guest, guestEmail: 'forger@example.com', roomId: room._id, checkIn: day(80), checkOut: day(81) });
    expect(forged.status).toBe(201);
    const stored = await Booking.findById(forged.body._id).setOptions({ allSandboxes: true });
    expect(stored.demoSessionId).toMatch(/^[a-f0-9]{32}$/); // throwaway sandbox, not shared data

    const review = await api().post('/api/testimonials').set('Authorization', 'Bearer x.y.z')
      .send({ name: 'Mallory', location: 'Nowhere', comment: 'Trying to post into shared data.', rating: 1 });
    expect(review.status).toBe(201);
    const shared = await api().get('/api/testimonials');
    expect(shared.body.some(t => t._id === review.body._id)).toBe(false);
  });

  it('lets real staff work on shared data even when a sandbox header is present', async () => {
    const sandboxId = crypto.randomBytes(16).toString('hex');
    const res = await api().post('/api/bookings').set(auth(admin)).set('X-Demo-Sandbox', sandboxId)
      .send({ ...guest, guestEmail: 'walkin@example.com', roomId: room._id, checkIn: day(90), checkOut: day(91), status: 'Confirmed', bookingSource: 'Front Desk' });
    expect(res.status).toBe(201);
    const stored = await Booking.findById(res.body._id).setOptions({ allSandboxes: true });
    expect(stored.demoSessionId ?? null).toBeNull(); // shared record (unset counts as shared)
    expect(stored.status).toBe('Confirmed');
  });

  it('shows a signed-in demo visitor their own sandbox on public pages', async () => {
    const visitor = await demoSession();
    const review = await api().post('/api/testimonials').set(auth(visitor))
      .send({ name: 'Visitor', location: 'Lisbon', comment: 'Testing the public form while signed in.', rating: 4 });
    expect(review.status).toBe(201);
    const mine = await api().get('/api/testimonials').set(auth(visitor));
    const anonymous = await api().get('/api/testimonials');
    expect(mine.body.some(t => t._id === review.body._id)).toBe(true);
    expect(anonymous.body.some(t => t._id === review.body._id)).toBe(false);
  });

  it('validates public testimonials and newsletter sign-ups', async () => {
    const bad = await api().post('/api/testimonials').send({ name: 'A', location: 'X', comment: 'short', rating: 9 });
    expect(bad.status).toBe(400);
    const good = await api().post('/api/testimonials').send({ name: 'Ada', location: 'London', comment: 'A wonderful stay, thank you all.', rating: 5, avatarUrl: 'javascript:alert(1)' });
    expect(good.status).toBe(201);
    expect(good.body.avatarUrl).toMatch(/^https:\/\/api\.dicebear\.com/);
    const email = await api().post('/api/subscribe').send({ email: 'not-an-email' });
    expect(email.status).toBe(400);
  });

  it('requires sign-in for internal data', async () => {
    for (const path of ['/api/bookings', '/api/guests', '/api/housekeeping/tasks', '/api/reports/dashboard', '/api/employees']) {
      const res = await api().get(path);
      expect(res.status).toBe(401);
    }
  });

  describe('booking lifecycle (staff)', () => {
    let booking;

    beforeAll(async () => {
      const res = await api().post('/api/bookings').set(auth(admin))
        .send({ ...guest, guestEmail: 'front.desk@example.com', roomId: room._id, checkIn: day(0), checkOut: day(2), status: 'Confirmed', bookingSource: 'Front Desk' });
      booking = res.body;
    });

    it('lets staff create confirmed front-desk bookings', () => {
      expect(booking.status).toBe('Confirmed');
      expect(booking.bookingSource).toBe('Front Desk');
    });

    it('refuses invalid status changes', async () => {
      const res = await api().patch(`/api/bookings/${booking._id}/status`).set(auth(admin)).send({ status: 'Checked Out' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/can move to/);
    });

    it('records partial and full payments and refuses overpayment', async () => {
      const half = Math.round(booking.totalAmount / 2);
      const p1 = await api().post(`/api/bookings/${booking._id}/payments`).set(auth(admin)).send({ amount: half, method: 'Cash' });
      expect(p1.body.paymentStatus).toBe('Partial');
      const over = await api().post(`/api/bookings/${booking._id}/payments`).set(auth(admin)).send({ amount: booking.totalAmount, method: 'Card' });
      expect(over.status).toBe(400);
      const p2 = await api().post(`/api/bookings/${booking._id}/payments`).set(auth(admin)).send({ amount: p1.body.balanceAmount, method: 'Card' });
      expect(p2.body.paymentStatus).toBe('Paid');
    });

    it('checks in, adds a charge, checks out and updates the room and guest', async () => {
      const inRes = await api().patch(`/api/bookings/${booking._id}/status`).set(auth(admin)).send({ status: 'Checked In' });
      expect(inRes.status).toBe(200);
      expect((await Room.findById(room._id)).status).toBe('Occupied');

      const charge = await api().post(`/api/bookings/${booking._id}/service-charge`).set(auth(admin)).send({ chargeType: 'minibar', amount: 24 });
      expect(charge.body.paymentStatus).toBe('Partial'); // new charge reopens the balance

      const outRes = await api().patch(`/api/bookings/${booking._id}/status`).set(auth(admin)).send({ status: 'Checked Out' });
      expect(outRes.status).toBe(200);
      const after = await Room.findById(room._id);
      expect(after.housekeepingStatus).toBe('Needs Cleaning');

      const invoice = await api().get(`/api/bookings/${booking._id}/invoice`).set(auth(admin));
      expect(invoice.body.items.some(i => i.description === 'Minibar')).toBe(true);
      expect(invoice.body.balanceDue).toBeGreaterThan(0);
    });
  });
});
