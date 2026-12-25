// Roles, token rules, guest management and seeder safety.
const Room = require('../../models/Room');
const Booking = require('../../models/Booking');
const Guest = require('../../models/Guest');
const User = require('../../models/User');
const { seedDemoData, removeDemoData } = require('../../services/demoSeed');
const { api, seed, loginAs, createStaff, auth } = require('../helpers');

describe('Roles and tokens', () => {
  beforeEach(async () => { await seed(); });

  it('lets staff work bookings but not delete rooms', async () => {
    const staff = await createStaff('frontdesk', 'Staff');
    const room = await Room.findOne({ roomNumber: '102' });
    const del = await api().delete(`/api/rooms/${room._id}`).set(auth(staff));
    expect(del.status).toBe(403);
    const list = await api().get('/api/bookings').set(auth(staff));
    expect(list.status).toBe(200);
    const employees = await api().get('/api/employees').set(auth(staff));
    expect(employees.status).toBe(403);
  });

  it('does not accept a refresh token as an access token', async () => {
    const admin = await loginAs('admin', 'Admin@12345');
    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${admin.refreshToken}`);
    expect(res.status).toBe(401);
    const refreshed = await api().post('/api/auth/refresh').send({ refreshToken: admin.refreshToken });
    expect(refreshed.status).toBe(200);
  });

  it('creates, validates and searches guests', async () => {
    const manager = await loginAs('manager', 'Manager@12345');
    const missing = await api().post('/api/guests').set(auth(manager)).send({ firstName: 'Only' });
    expect(missing.status).toBe(400);
    const created = await api().post('/api/guests').set(auth(manager)).send({
      firstName: 'Zara', lastName: 'Ali', email: 'zara.ali@example.com', phone: '+971 4 555 0101', loyaltyPoints: 99999,
    });
    expect(created.status).toBe(201);
    expect(created.body.loyaltyPoints).toBe(0); // not settable through the form
    const dup = await api().post('/api/guests').set(auth(manager)).send({ firstName: 'Zara', lastName: 'Ali', email: 'zara.ali@example.com', phone: '1234567' });
    expect(dup.status).toBe(409);
    const search = await api().get('/api/guests?search=(((((').set(auth(manager));
    expect(search.status).toBe(200); // regex characters are escaped
  });

  it('returns dashboard figures from the database', async () => {
    const admin = await loginAs('admin', 'Admin@12345');
    const res = await api().get('/api/reports/dashboard').set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body.totalRooms).toBe(12);
    expect(res.body.currentOccupancy).toBe(5);
    expect(res.body.todayCheckIns).toBe(3);
    expect(res.body.todayCheckOuts).toBe(2);
    expect(res.body.blockedRooms).toBe(1);
    // 11 sellable rooms; tonight: 3 staying on + 3 arrivals + any upcoming overlap -> never more than sellable
    expect(res.body.availableRooms).toBeGreaterThanOrEqual(0);
    expect(res.body.availableRooms).toBeLessThanOrEqual(11 - 6);
    expect(res.body.occupancyRate).toBeCloseTo((5 / 11) * 100, 1);
  });
});

describe('Seeder safety', () => {
  it('is repeatable and never duplicates sample data', async () => {
    const first = await seedDemoData({ log: () => {} });
    const counts = { rooms: await Room.countDocuments(), bookings: await Booking.countDocuments(), guests: await Guest.countDocuments() };
    const second = await seedDemoData({ log: () => {} });
    expect(first.created).toBeGreaterThan(50);
    expect(second.created).toBe(0);
    expect(await Room.countDocuments()).toBe(counts.rooms);
    expect(await Booking.countDocuments()).toBe(counts.bookings);
    expect(await Guest.countDocuments()).toBe(counts.guests);
  });

  it('leaves real records alone, skips clashes and removes only sample data', async () => {
    const real = await Room.create({ name: 'Real Room', roomNumber: '101', roomType: 'Standard', description: 'Existing hotel data', basePricePerNight: 80, capacity: 2 });
    const realGuest = await Guest.create({ firstName: 'Real', lastName: 'Guest', email: 'real.guest@example.com', phone: '+1 555 0100' });
    const staffUser = await User.create({ username: 'admin', password: 'Existing@123', role: 'Admin' });

    const report = await seedDemoData({ log: () => {} });
    expect(report.skipped.some(line => line.includes('room-101'))).toBe(true);
    expect((await Room.findById(real._id)).name).toBe('Real Room');
    expect(await (await User.findById(staffUser._id).select('+password')).matchPassword('Existing@123')).toBe(true);

    await removeDemoData();
    expect(await Room.findById(real._id)).not.toBeNull();
    expect(await Guest.findById(realGuest._id)).not.toBeNull();
    expect(await User.findById(staffUser._id)).not.toBeNull();
    expect(await Room.countDocuments({ demoSeed: true })).toBe(0);
    expect(await Booking.countDocuments({ demoSeed: true })).toBe(0);
    expect(await User.countDocuments({ isDemo: true })).toBe(0);
  });
});
