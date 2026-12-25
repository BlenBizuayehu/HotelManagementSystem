// Starter records for a new demo visitor.
//
// Sample data is protected, so a visitor could look at today's arrivals but never check
// one in. When a demo session starts, this creates a few bookings *inside the visitor's
// sandbox* (runs within runInSandbox) so the front-desk workflow can be tried at once:
// two arrivals to check in and one in-house guest to check out, plus two housekeeping
// tasks and a spa appointment the visitor can work on. They expire with the sandbox. Rooms are chosen among rooms that are free today in the sample data.

const Booking = require('../models/Booking');
const Room = require('../models/Room');
const HousekeepingTask = require('../models/HousekeepingTask');
const Service = require('../models/Service');
const ServiceBooking = require('../models/ServiceBooking');
const { currentSandbox } = require('../utils/demoSandbox');

const at = (dayOffset, hour) => { const d = new Date(); d.setHours(hour, 0, 0, 0); d.setDate(d.getDate() + dayOffset); return d; };

const STARTERS = [
  { firstName: 'Amara', lastName: 'Bekele', email: 'amara.bekele@example.com', phone: '+251 911 300 011', startOffset: 0, nights: 1, status: 'Confirmed', guests: 2, request: 'Late arrival, around 21:00.' },
  { firstName: 'Lucas', lastName: 'Moreau', email: 'lucas.moreau@example.com', phone: '+33 1 5555 0123', startOffset: 0, nights: 2, status: 'Confirmed', guests: 3, request: 'Extra bed for a child.' },
  { firstName: 'Priya', lastName: 'Nair', email: 'priya.nair@example.com', phone: '+91 22 5555 0199', startOffset: -1, nights: 1, status: 'Checked In', guests: 1, request: 'Taxi to the airport after check-out.' },
];

const overlaps = (booking, start, end) => booking.checkIn < end && booking.checkOut > start;

const ensureDemoStarterData = async () => {
  const sandboxId = currentSandbox();
  if (!sandboxId) return [];

  // Only once per sandbox.
  const already = await Booking.countDocuments({ demoSessionId: sandboxId, bookingSource: 'Front Desk', notes: 'demo-starter' });
  if (already > 0) return [];

  const rooms = await Room.find({ isMaintenanceBlocked: false }).sort({ basePricePerNight: 1 });
  const active = await Booking.find({ status: { $in: ['Pending', 'Confirmed', 'Checked In'] }, itemType: 'Room' }).select('roomId checkIn checkOut');

  const created = [];
  const taken = [];
  for (const starter of STARTERS) {
    const checkIn = at(starter.startOffset, 15);
    const checkOut = at(starter.startOffset + starter.nights, 11);
    const room = rooms.find(r =>
      r.capacity >= starter.guests &&
      !taken.includes(String(r._id)) &&
      !active.some(b => String(b.roomId) === String(r._id) && overlaps(b, checkIn, checkOut)));
    if (!room) continue;
    taken.push(String(room._id));

    const booking = new Booking({
      guestName: `${starter.firstName} ${starter.lastName}`,
      guestEmail: starter.email,
      guestPhone: starter.phone,
      numberOfGuests: starter.guests,
      itemName: room.name,
      itemType: 'Room',
      roomId: room._id,
      roomNumber: room.roomNumber,
      roomType: room.roomType,
      checkIn,
      checkOut,
      checkInTime: starter.status === 'Checked In' ? checkIn : undefined,
      status: starter.status,
      bookingSource: 'Front Desk',
      basePricePerNight: room.basePricePerNight,
      totalRoomCost: room.basePricePerNight * starter.nights,
      totalAmount: 0,
      specialRequests: starter.request,
      notes: 'demo-starter',
    });
    booking.calculateTotal();
    await booking.save();
    created.push(booking);
  }

  // Housekeeping: an inspection before the first arrival, a stayover clean for the in-house guest.
  const arrival = created.find(b => b.status === 'Confirmed');
  const inHouse = created.find(b => b.status === 'Checked In');
  const tasks = [
    arrival && { booking: arrival, taskType: 'Inspection', priority: 'High', notes: `Final check before ${arrival.guestName} arrives.` },
    inHouse && { booking: inHouse, taskType: 'Stayover Clean', priority: 'Medium', notes: 'Fresh towels; guest leaves for the airport after check-out.' },
  ].filter(Boolean);
  for (const t of tasks) {
    await HousekeepingTask.create({
      roomId: t.booking.roomId, roomNumber: t.booking.roomNumber, taskType: t.taskType, priority: t.priority,
      scheduledFor: new Date(), notes: t.notes, bookingId: t.booking._id, guestName: t.booking.guestName,
    });
  }

  // A spa appointment later today for one of the arrivals.
  const spa = await Service.findOne({ category: 'Spa & Wellness', isAvailable: true }).sort({ price: 1 });
  if (spa && arrival) {
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    await ServiceBooking.create({
      service: spa._id, guestName: arrival.guestName, guestEmail: arrival.guestEmail, guestPhone: arrival.guestPhone,
      bookingDate: today, bookingTime: '18:00', duration: spa.duration, totalPrice: spa.price, notes: 'Booked with the room. demo-starter',
    });
  }
  return created;
};

module.exports = { ensureDemoStarterData };
