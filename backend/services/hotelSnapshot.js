// A compact summary of the hotel's current state, for the AI assistant.
// Runs inside the caller's sandbox (if any), so it only contains data the caller can see.

const Room = require('../models/Room');
const Booking = require('../models/Booking');
const InventoryItem = require('../models/InventoryItem');
const HousekeepingTask = require('../models/HousekeepingTask');
const Schedule = require('../models/Schedule');
const { startOfUtcDay, DAY_MS } = require('./availability');

const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

const buildHotelSnapshot = async () => {
  const today = startOfUtcDay(new Date());
  const tomorrow = new Date(today + DAY_MS);
  const in7 = new Date(today + 7 * DAY_MS);
  const ago30 = new Date(today - 30 * DAY_MS);

  const [rooms, active, recent, inventory, tasks, schedules] = await Promise.all([
    Room.find().select('roomNumber name roomType basePricePerNight capacity status housekeepingStatus isMaintenanceBlocked').sort({ roomNumber: 1 }).lean(),
    Booking.find({ status: { $in: ['Pending', 'Confirmed', 'Checked In'] }, checkIn: { $lt: in7 } })
      .select('guestName roomNumber status checkIn checkOut numberOfGuests totalAmount paymentStatus specialRequests').lean(),
    Booking.find({ status: 'Checked Out', checkOut: { $gte: ago30 } }).select('totalAmount checkOut').lean(),
    InventoryItem.find().select('name category stock reorderThreshold unit').lean(),
    HousekeepingTask.find({ status: { $in: ['Pending', 'In Progress', 'Failed'] } }).populate('assignedTo', 'name').select('roomNumber taskType priority status assignedTo').lean(),
    Schedule.find({ date: day(new Date()) }).populate('employeeId', 'name department').populate('shift', 'name startTime endTime').lean(),
  ]);

  const stays = active.map(b => ({
    guest: b.guestName, room: b.roomNumber, status: b.status, checkIn: day(b.checkIn), checkOut: day(b.checkOut),
    guests: b.numberOfGuests, total: b.totalAmount, payment: b.paymentStatus, request: b.specialRequests || undefined,
  }));
  const isToday = (d) => startOfUtcDay(new Date(d)) === today;

  return {
    today: day(new Date()),
    rooms: rooms.map(r => ({ number: r.roomNumber, name: r.name, type: r.roomType, price: r.basePricePerNight, sleeps: r.capacity, status: r.status, housekeeping: r.housekeepingStatus, blocked: r.isMaintenanceBlocked || undefined })),
    inHouse: stays.filter(s => s.status === 'Checked In'),
    arrivalsToday: stays.filter(s => s.status !== 'Checked In' && isToday(s.checkIn)),
    departuresToday: stays.filter(s => s.status === 'Checked In' && startOfUtcDay(new Date(s.checkOut)) <= today),
    upcomingNext7Days: stays.filter(s => s.status !== 'Checked In' && new Date(s.checkIn) >= tomorrow),
    revenueLast30Days: Math.round(recent.reduce((sum, b) => sum + (b.totalAmount || 0), 0) * 100) / 100,
    lowStock: inventory.filter(i => i.stock <= i.reorderThreshold).map(i => ({ item: i.name, stock: i.stock, reorderAt: i.reorderThreshold, unit: i.unit })),
    openHousekeepingTasks: tasks.map(t => ({ room: t.roomNumber, type: t.taskType, priority: t.priority, status: t.status, assignedTo: t.assignedTo ? t.assignedTo.name : null })),
    staffOnDutyToday: schedules.filter(s => s.employeeId && s.shift).map(s => ({ name: s.employeeId.name, department: s.employeeId.department, shift: `${s.shift.name} ${s.shift.startTime}-${s.shift.endTime}` })),
  };
};

module.exports = { buildHotelSnapshot };
