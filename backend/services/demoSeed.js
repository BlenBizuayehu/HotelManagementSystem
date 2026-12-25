// Safe, repeatable demo-data initialisation.
//
// Safety rules (see README "Demo data"):
//   - Only records carrying demoSeed=true and a demoKey are created or updated.
//   - Nothing is ever deleted here. Existing records without demoSeed are never modified.
//   - If a real record already uses a unique value (for example room number 101), the
//     sample record is skipped and reported instead of overwriting the real one.
//   - Staff accounts (admin, manager) are only created when missing; existing passwords
//     are never changed. The public demo account is (re)created with its public password.
//   - Re-running refreshes dates, so "today's arrivals" stay current.

const crypto = require('crypto');
const mongoose = require('mongoose');

const User = require('../models/User');
const Room = require('../models/Room');
const Service = require('../models/Service');
const Employee = require('../models/Employee');
const Shift = require('../models/Shift');
const Schedule = require('../models/Schedule');
const InventoryItem = require('../models/InventoryItem');
const Testimonial = require('../models/Testimonial');
const SpaGymAppointment = require('../models/SpaGymAppointment');
const Guest = require('../models/Guest');
const Booking = require('../models/Booking');
const HousekeepingTask = require('../models/HousekeepingTask');
const ServiceBooking = require('../models/ServiceBooking');
const Post = require('../models/Post');

const demo = require('../data/demoData');
const posts = require('../data/posts');

const DEMO_USERNAME = 'demo';
const DEMO_PASSWORD = 'Demo@1234';

// Models whose records the seeder owns (identified by demoSeed=true).
const SEEDED_MODELS = [Room, Service, Employee, Shift, Schedule, InventoryItem, Testimonial, SpaGymAppointment, Guest, Booking, HousekeepingTask, ServiceBooking, Post];

const isDuplicateKey = (err) => err && (err.code === 11000 || err.status === 409 || /already exists/.test(err.message || ''));

const createReport = () => ({ created: 0, updated: 0, skipped: [] });

// Create or update one sample record identified by its demo key.
const upsert = async (Model, key, data, report) => {
  const existing = await Model.findOne({ demoKey: key });
  try {
    if (existing) {
      existing.set(data);
      await existing.save();
      report.updated += 1;
      return existing;
    }
    const doc = new Model({ ...data, demoKey: key, demoSeed: true });
    await doc.save();
    report.created += 1;
    return doc;
  } catch (err) {
    if (isDuplicateKey(err)) {
      report.skipped.push(`${Model.modelName} ${key}: a non-demo record already uses the same unique value; left it untouched.`);
      return null;
    }
    throw err;
  }
};

const generatedPassword = () => crypto.randomBytes(9).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) + 'a7@Q';

const ensureStaffAccount = async (username, role, envName, report, log) => {
  const existing = await User.findOne({ username });
  if (existing) {
    report.skipped.push(`User "${username}" already exists; password and role left unchanged.`);
    return existing;
  }
  const password = process.env[envName] || generatedPassword();
  const user = await User.create({ username, password, role, displayName: username === 'admin' ? 'Hotel Administrator' : 'Front Office Manager' });
  report.created += 1;
  if (!process.env[envName]) log(`Generated password for "${username}": ${password}  (shown once; save it now or set ${envName})`);
  return user;
};

const ensureDemoAccount = async (report) => {
  const existing = await User.findOne({ username: DEMO_USERNAME }).select('+password');
  if (existing && !existing.isDemo) {
    report.skipped.push(`A non-demo user named "${DEMO_USERNAME}" exists; it was not converted. Rename it to enable the public demo account.`);
    return null;
  }
  if (existing) {
    existing.password = DEMO_PASSWORD;
    existing.role = 'Admin';
    existing.displayName = 'Demo Visitor';
    existing.failedLoginAttempts = 0;
    existing.lockUntil = null;
    await existing.save();
    report.updated += 1;
    return existing;
  }
  const user = await User.create({ username: DEMO_USERNAME, password: DEMO_PASSWORD, role: 'Admin', isDemo: true, displayName: 'Demo Visitor' });
  report.created += 1;
  return user;
};

const paymentsFor = (status, total, checkIn) => {
  if (status === 'Paid') return [{ amount: total, method: 'Card', reference: 'Card terminal', paidAt: checkIn, recordedBy: 'Front Office' }];
  if (status === 'Partial') return [{ amount: Math.round(total * 0.3), method: 'Online', reference: 'Booking deposit', paidAt: new Date(checkIn.getTime() - 7 * 86400000), recordedBy: 'Online booking' }];
  return [];
};

/**
 * Detect indexes whose definition changed (for example invoiceNumber becoming sparse).
 * Returns a list of { model, toDrop, toCreate }. Nothing is changed.
 */
const checkIndexes = async () => {
  const pending = [];
  for (const Model of [...SEEDED_MODELS, User]) {
    try {
      await Model.createCollection().catch(() => {});
      const diff = await Model.diffIndexes();
      const toDrop = (diff.toDrop || []).filter(name => name !== '_id_');
      if (toDrop.length || (diff.toCreate || []).length) {
        pending.push({ model: Model.modelName, toDrop, toCreate: (diff.toCreate || []).map(spec => JSON.stringify(spec)) });
      }
    } catch (err) {
      pending.push({ model: Model.modelName, error: err.message });
    }
  }
  return pending;
};

// Rebuild indexes to match the schemas. Drops only indexes that the schema no longer
// declares (or declares with different options); documents are not touched.
const syncIndexes = async (log = console.log) => {
  for (const Model of [...SEEDED_MODELS, User]) {
    const dropped = await Model.syncIndexes();
    if (dropped && dropped.length) log(`  ${Model.modelName}: rebuilt indexes ${dropped.join(', ')}`);
  }
};

const seedDemoData = async ({ log = console.log, createStaffAccounts = true } = {}) => {
  const report = createReport();

  // Accounts. Automatic refreshes skip staff accounts: a generated password must be shown
  // to a person, which only the command line can do.
  if (createStaffAccounts) {
    await ensureStaffAccount('admin', 'Admin', 'SEED_ADMIN_PASSWORD', report, log);
    await ensureStaffAccount('manager', 'Manager', 'SEED_MANAGER_PASSWORD', report, log);
  }
  await ensureDemoAccount(report);

  // Shifts and staff
  const shiftByKey = {};
  for (const { key, ...data } of demo.shifts) shiftByKey[key] = await upsert(Shift, key, data, report);

  const employeeByKey = {};
  for (const { key, ...data } of demo.employees) employeeByKey[key] = await upsert(Employee, key, data, report);

  for (const [empKey, week] of demo.rota) {
    for (let day = 0; day < week.length; day += 1) {
      const employee = employeeByKey[empKey];
      const shift = week[day] && shiftByKey[week[day]];
      const key = `sched-${empKey}-${day}`;
      if (!employee || !shift) continue;
      await upsert(Schedule, key, { employeeId: employee._id, date: demo.isoDay(day), shift: shift._id }, report);
    }
  }

  // Rooms
  const roomByNumber = {};
  for (const { key, ...data } of demo.rooms) {
    const state = demo.roomState[data.roomNumber] || { status: 'Available', housekeepingStatus: 'Clean' };
    const roomData = {
      ...data,
      status: state.status,
      housekeepingStatus: state.housekeepingStatus,
      isMaintenanceBlocked: Boolean(state.isMaintenanceBlocked),
      currentBooking: null,
      lastCleaned: demo.daysFromNow(-1, 10),
      maintenanceRequests: data.roomNumber === demo.maintenance.roomNumber
        ? [{ issue: demo.maintenance.issue, priority: demo.maintenance.priority, status: 'In Progress', reportedAt: demo.daysFromNow(-1, 9), notes: 'Abel Kebede is waiting for the replacement mixer tap.' }]
        : [],
    };
    roomByNumber[data.roomNumber] = await upsert(Room, key, roomData, report);
  }

  // Catalogue and content
  const serviceByKey = {};
  for (const { key, ...data } of demo.services) serviceByKey[key] = await upsert(Service, key, data, report);
  for (const { key, ...data } of demo.inventory) await upsert(InventoryItem, key, { ...data, lastRestockDate: demo.daysFromNow(-12) }, report);
  for (const { key, ...data } of demo.testimonials) await upsert(Testimonial, key, data, report);
  for (const { key, ...data } of demo.spaAppointments) await upsert(SpaGymAppointment, key, data, report);
  for (let i = 0; i < posts.length; i += 1) await upsert(Post, `post-${i + 1}`, posts[i], report);

  // Guests
  const guestByKey = {};
  for (const { key, ...data } of demo.guests) guestByKey[key] = await upsert(Guest, key, data, report);

  // Bookings
  const stats = {};
  for (let i = 0; i < demo.bookingPlans.length; i += 1) {
    const [key, guestKey, roomNumber, startOffset, nights, status, paymentStatus, numberOfGuests, bookingSource] = demo.bookingPlans[i];
    const guest = guestByKey[guestKey];
    const room = roomByNumber[roomNumber];
    if (!guest || !room) { report.skipped.push(`Booking ${key}: its room or guest was skipped.`); continue; }

    const checkIn = demo.daysFromNow(startOffset, 15);
    const checkOut = demo.daysFromNow(startOffset + nights, 11);
    const totalRoomCost = room.basePricePerNight * nights;
    const taxAmount = Math.round(totalRoomCost * 0.1 * 100) / 100;
    const totalAmount = Math.round((totalRoomCost + taxAmount) * 100) / 100;
    const payments = paymentsFor(paymentStatus, totalAmount, checkIn);
    const depositAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const serial = String(i + 1).padStart(4, '0');
    const invoiced = ['Confirmed', 'Checked In', 'Checked Out'].includes(status);

    const booking = await upsert(Booking, key, {
      // Explicit references: the model derives them from the clock, which collides in a batch.
      bookingReference: `BK-DEMO-${serial}`,
      invoiceNumber: invoiced ? `INV-DEMO-${serial}` : undefined,
      invoiceGenerated: status === 'Checked Out',
      guestName: `${guest.firstName} ${guest.lastName}`,
      guestEmail: guest.email,
      guestPhone: guest.phone,
      guestId: guest._id,
      numberOfGuests,
      numberOfAdults: Math.min(numberOfGuests, 2),
      numberOfChildren: Math.max(0, numberOfGuests - 2),
      itemName: room.name,
      itemType: 'Room',
      roomId: room._id,
      roomNumber: room.roomNumber,
      roomType: room.roomType,
      checkIn,
      checkOut,
      checkInTime: ['Checked In', 'Checked Out'].includes(status) ? checkIn : undefined,
      checkOutTime: status === 'Checked Out' ? checkOut : undefined,
      status,
      bookingSource,
      basePricePerNight: room.basePricePerNight,
      totalRoomCost,
      taxAmount,
      totalAmount,
      payments,
      depositAmount,
      balanceAmount: Math.round((totalAmount - depositAmount) * 100) / 100,
      paymentStatus,
      paymentMethod: payments[0] ? payments[0].method : 'Card',
      paidAt: paymentStatus === 'Paid' ? checkIn : undefined,
      cancelledAt: status === 'Cancelled' ? demo.daysFromNow(-1) : undefined,
      cancelledBy: status === 'Cancelled' ? 'Guest' : undefined,
      cancellationReason: status === 'Cancelled' ? 'Change of travel plans' : undefined,
      specialRequests: key === 'bk-07' ? 'Cot for a toddler, please.' : key === 'bk-03' ? 'Airport pickup on departure.' : undefined,
    }, report);
    if (!booking) continue;

    if (status === 'Checked In') {
      room.currentBooking = booking._id;
      await room.save();
    }
    if (['Checked In', 'Checked Out'].includes(status)) {
      const s = stats[guestKey] || (stats[guestKey] = { bookings: 0, nights: 0, spent: 0, last: null });
      s.bookings += 1;
      s.nights += nights;
      s.spent += status === 'Checked Out' ? totalAmount : 0;
      s.last = !s.last || checkIn > s.last ? checkIn : s.last;
    }
  }

  // Guest history derived from the bookings above
  for (const [guestKey, s] of Object.entries(stats)) {
    const guest = guestByKey[guestKey];
    if (!guest) continue;
    guest.totalBookings = s.bookings;
    guest.totalNights = s.nights;
    guest.totalSpent = Math.round(s.spent * 100) / 100;
    guest.lastBookingDate = s.last;
    guest.lastVisitDate = s.last;
    await guest.save();
  }

  // Housekeeping
  for (const [key, roomNumber, taskType, priority, status, empKey, notes] of demo.housekeepingTasks) {
    const room = roomByNumber[roomNumber];
    if (!room) continue;
    const employee = employeeByKey[empKey];
    await upsert(HousekeepingTask, key, {
      roomId: room._id,
      roomNumber,
      taskType,
      priority,
      status,
      assignedTo: employee ? employee._id : undefined,
      scheduledFor: demo.daysFromNow(0, 9),
      startedAt: ['In Progress', 'Completed', 'Inspected'].includes(status) ? demo.daysFromNow(0, 9) : undefined,
      completedAt: ['Completed', 'Inspected'].includes(status) ? demo.daysFromNow(0, 10) : undefined,
      inspectedAt: status === 'Inspected' ? demo.daysFromNow(0, 11) : undefined,
      notes,
      checklist: [
        { item: 'Make beds with fresh linen', completed: status !== 'Pending' },
        { item: 'Clean and restock bathroom', completed: ['Completed', 'Inspected'].includes(status) },
        { item: 'Restock minibar and amenities', completed: ['Completed', 'Inspected'].includes(status) },
      ],
    }, report);
  }

  // Service bookings
  for (const [key, serviceKey, guestName, guestEmail, dayOffset, time, status, empKey, paymentStatus] of demo.serviceBookings) {
    const service = serviceByKey[serviceKey];
    if (!service) continue;
    await upsert(ServiceBooking, key, {
      service: service._id,
      guestName,
      guestEmail,
      bookingDate: demo.daysFromNow(dayOffset),
      bookingTime: time,
      duration: service.duration,
      assignedStaff: empKey && employeeByKey[empKey] ? employeeByKey[empKey]._id : undefined,
      status,
      totalPrice: service.price,
      paymentStatus,
    }, report);
  }

  return report;
};

// Remove only sample records (demoSeed=true) and the demo account. Real data is untouched.
const removeDemoData = async () => {
  const removed = {};
  for (const Model of SEEDED_MODELS) {
    const result = await Model.deleteMany({ demoSeed: true });
    removed[Model.modelName] = result.deletedCount;
  }
  const users = await User.deleteMany({ isDemo: true });
  removed.User = users.deletedCount;
  return removed;
};

// Remove records created by demo visitors before their automatic expiry.
const purgeSandboxes = async () => {
  const removed = {};
  for (const name of mongoose.modelNames()) {
    const Model = mongoose.model(name);
    if (!Model.schema.path('demoSessionId')) continue;
    const result = await Model.deleteMany({ demoSessionId: { $ne: null } }).setOptions({ allSandboxes: true });
    removed[name] = result.deletedCount;
  }
  return removed;
};

module.exports = { seedDemoData, removeDemoData, purgeSandboxes, checkIndexes, syncIndexes, DEMO_USERNAME, DEMO_PASSWORD };
