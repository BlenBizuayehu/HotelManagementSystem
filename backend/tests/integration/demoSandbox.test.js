// Demo access: visitors work in isolated sandboxes and cannot change sample data.
global.__persistData = true;

const Room = require('../../models/Room');
const Booking = require('../../models/Booking');
const { api, seed, loginAs, demoSession, auth } = require('../helpers');

describe('Demo sandbox', () => {
  let admin;
  let visitorA;
  let visitorB;
  let sampleRoom;

  beforeAll(async () => {
    await seed();
    admin = await loginAs('admin', 'Admin@12345');
    visitorA = await demoSession();
    visitorB = await demoSession();
    sampleRoom = await Room.findOne({ roomNumber: '101' });
  });

  it('starts a demo session with a sandbox and no password', () => {
    expect(visitorA.user.isDemo).toBe(true);
    expect(visitorA.demo.sandboxId).toMatch(/^[a-f0-9]{32}$/);
    expect(visitorA.demo.sandboxId).not.toBe(visitorB.demo.sandboxId);
  });

  it('refuses edits to sample rooms with 403', async () => {
    const res = await api().put(`/api/rooms/${sampleRoom._id}`).set(auth(visitorA)).send({ name: 'Hacked' });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/protected/i);
    expect((await Room.findById(sampleRoom._id)).name).toBe('Garden Standard');
  });

  it('cannot be bypassed with a crafted URL (old read-only regex hole)', async () => {
    const quietRoom = await Room.findOne({ roomNumber: '203' }); // no active bookings
    const res = await api().delete(`/api/rooms/${quietRoom._id}?x=/gemini/`).set(auth(visitorA));
    expect(res.status).toBe(403);
    expect(await Room.findById(quietRoom._id)).not.toBeNull();
  });

  it('refuses changes to sample bookings', async () => {
    const sample = await Booking.findOne({ demoKey: 'bk-06' }); // Confirmed, arriving today
    const res = await api().patch(`/api/bookings/${sample._id}/status`).set(auth(visitorA)).send({ status: 'Cancelled' });
    expect(res.status).toBe(403);
    expect((await Booking.findById(sample._id)).status).toBe('Confirmed');
  });

  it('lets a visitor create records that only their sandbox sees, with an expiry', async () => {
    const created = await api().post('/api/rooms').set(auth(visitorA)).send({
      name: 'Visitor Suite', roomNumber: 'V-1', roomType: 'Suite', description: 'Made by a visitor', basePricePerNight: 300, capacity: 2,
    });
    expect(created.status).toBe(201);
    const stored = await Room.findById(created.body._id).setOptions({ allSandboxes: true });
    expect(stored.demoSessionId).toBe(visitorA.demo.sandboxId);
    expect(stored.demoExpiresAt.getTime()).toBeGreaterThan(Date.now());

    const seenByA = await api().get('/api/rooms').set(auth(visitorA));
    const seenByB = await api().get('/api/rooms').set(auth(visitorB));
    const seenByAdmin = await api().get('/api/rooms').set(auth(admin));
    expect(seenByA.body.some(r => r.roomNumber === 'V-1')).toBe(true);
    expect(seenByB.body.some(r => r.roomNumber === 'V-1')).toBe(false);
    expect(seenByAdmin.body.some(r => r.roomNumber === 'V-1')).toBe(false); // visitor data never reaches real staff

    // ...and can edit and delete it
    const edit = await api().put(`/api/rooms/${created.body._id}`).set(auth(visitorA)).send({ name: 'Visitor Suite II' });
    expect(edit.status).toBe(200);
    const otherVisitor = await api().delete(`/api/rooms/${created.body._id}`).set(auth(visitorB));
    expect(otherVisitor.status).toBe(404);
    const del = await api().delete(`/api/rooms/${created.body._id}`).set(auth(visitorA));
    expect(del.status).toBe(200);
  });

  it('gives each visitor starter bookings to try the front desk', async () => {
    const res = await api().get('/api/bookings').set(auth(visitorA));
    const starters = res.body.filter(b => b.notes === 'demo-starter');
    expect(starters.length).toBe(3);
    const seenByB = await api().get('/api/bookings').set(auth(visitorB));
    const idsB = new Set(seenByB.body.map(b => b._id));
    starters.forEach(b => expect(idsB.has(b._id)).toBe(false));

    // Workable housekeeping tasks and a spa appointment of their own, too.
    const HousekeepingTask = require('../../models/HousekeepingTask');
    const ServiceBooking = require('../../models/ServiceBooking');
    const sandboxId = visitorA.demo.sandboxId;
    expect(await HousekeepingTask.countDocuments({ demoSessionId: sandboxId }).setOptions({ allSandboxes: true })).toBe(2);
    expect(await ServiceBooking.countDocuments({ demoSessionId: sandboxId }).setOptions({ allSandboxes: true })).toBe(1);
    const task = (await api().get('/api/housekeeping/tasks').set(auth(visitorA))).body.find(t => t.taskType === 'Inspection' && t.demoSessionId === sandboxId);
    const started = await api().patch(`/api/housekeeping/tasks/${task._id}/status`).set(auth(visitorA)).send({ status: 'In Progress' });
    expect(started.status).toBe(200);
  });

  it('runs check-in, payment and check-out on a starter booking', async () => {
    const list = await api().get('/api/bookings').set(auth(visitorA));
    const arrival = list.body.find(b => b.notes === 'demo-starter' && b.status === 'Confirmed');

    const before = (await api().get('/api/reports/dashboard').set(auth(visitorA))).body;
    const checkIn = await api().patch(`/api/bookings/${arrival._id}/status`).set(auth(visitorA)).send({ status: 'Checked In' });
    expect(checkIn.status).toBe(200);
    expect(checkIn.body.status).toBe('Checked In');

    // Dashboard figures follow the visitor's own check-in, and nobody else's.
    const after = (await api().get('/api/reports/dashboard').set(auth(visitorA))).body;
    const other = (await api().get('/api/reports/dashboard').set(auth(visitorB))).body;
    expect(after.currentOccupancy).toBe(before.currentOccupancy + 1);
    expect(after.todayCheckIns).toBe(before.todayCheckIns - 1);
    expect(other.currentOccupancy).toBe(before.currentOccupancy);

    // The visitor's room board follows their check-in; another visitor's does not.
    const boardA = await api().get('/api/rooms').set(auth(visitorA));
    const boardB = await api().get('/api/rooms').set(auth(visitorB));
    const roomId = String(arrival.roomId._id || arrival.roomId);
    expect(boardA.body.find(r => r._id === roomId).occupancy.state).toMatch(/Occupied|Departing/);
    expect(['Occupied', 'Departing']).not.toContain(boardB.body.find(r => r._id === roomId).occupancy.state);

    const pay = await api().post(`/api/bookings/${arrival._id}/payments`).set(auth(visitorA)).send({ amount: checkIn.body.totalAmount, method: 'Card' });
    expect(pay.status).toBe(201);
    expect(pay.body.paymentStatus).toBe('Paid');
    const takings = (await api().get('/api/reports/dashboard').set(auth(visitorA))).body.todayRevenue;
    expect(takings).toBeCloseTo(after.todayRevenue + checkIn.body.totalAmount, 2);

    const checkOut = await api().patch(`/api/bookings/${arrival._id}/status`).set(auth(visitorA)).send({ status: 'Checked Out' });
    expect(checkOut.status).toBe(200);

    const tasks = await api().get('/api/housekeeping/tasks').set(auth(visitorA));
    expect(tasks.body.some(t => t.roomNumber === arrival.roomNumber && t.taskType === 'Checkout Clean' && t.status === 'Pending')).toBe(true);

    const invoice = await api().get(`/api/bookings/${arrival._id}/invoice`).set(auth(visitorA));
    expect(invoice.status).toBe(200);
    expect(invoice.body.balanceDue).toBe(0);
    expect(invoice.body.payments).toHaveLength(1);

    // The protected sample room itself was not modified.
    const room = await Room.findById(roomId);
    expect(room.status).not.toBe('Cleaning');
  });

  it('keeps the shared demo account from being locked out', async () => {
    for (let i = 0; i < 6; i += 1) {
      await api().post('/api/auth/login').send({ username: 'demo', password: 'wrong-password' });
    }
    const res = await api().post('/api/auth/login').send({ username: 'demo', password: 'Demo@1234' });
    expect(res.status).toBe(200);
    expect(res.body.demo.sandboxId).toBeDefined();
  });
});
