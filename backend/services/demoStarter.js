// Starter records for a new demo visitor.
//
// Sample data is protected, so a visitor could look at today's arrivals but never check
// one in. When a demo session starts, this creates a few bookings *inside the visitor's
// sandbox* (runs within runInSandbox) so the front-desk workflow can be tried at once:
// two arrivals to check in and one in-house guest to check out. They expire with the
// sandbox. Rooms are chosen among rooms that are free today in the sample data.

const Booking = require('../models/Booking');
const Room = require('../models/Room');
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
  return created;
};

module.exports = { ensureDemoStarterData };
