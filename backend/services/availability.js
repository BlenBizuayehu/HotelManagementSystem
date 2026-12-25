// Date-based room availability.
// A room is free for a stay when it is not blocked for maintenance and no active booking
// (Pending, Confirmed or Checked In) overlaps the requested nights. The room's *current*
// status (Occupied today, Reserved for tonight ...) does not matter for future dates.

const Booking = require('../models/Booking');
const Room = require('../models/Room');

const ACTIVE_STATUSES = ['Pending', 'Confirmed', 'Checked In'];
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_NIGHTS = 30;
const MAX_DAYS_AHEAD = 365;

// "2027-01-10" -> check-in at 15:00 UTC / check-out at 11:00 UTC on that day.
const parseDay = (value, hourUtc) => {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, hourUtc, 0, 0));
  return date.getUTCMonth() === m - 1 ? date : null;
};

const startOfUtcDay = (date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

/** Validate a stay. Returns { checkIn, checkOut, nights } or { error }. */
const parseStay = (checkInValue, checkOutValue, { allowPast = false } = {}) => {
  const checkIn = parseDay(checkInValue, 15);
  const checkOut = parseDay(checkOutValue, 11);
  if (!checkIn || !checkOut) return { error: 'Please choose valid check-in and check-out dates.' };
  const nights = Math.round((startOfUtcDay(checkOut) - startOfUtcDay(checkIn)) / DAY_MS);
  if (nights < 1) return { error: 'Check-out must be at least one night after check-in.' };
  if (nights > MAX_NIGHTS) return { error: `Stays are limited to ${MAX_NIGHTS} nights.` };
  const today = startOfUtcDay(new Date());
  if (!allowPast && startOfUtcDay(checkIn) < today - DAY_MS) return { error: 'Check-in cannot be in the past.' };
  if (startOfUtcDay(checkIn) > today + MAX_DAYS_AHEAD * DAY_MS) return { error: 'Bookings open one year ahead.' };
  return { checkIn, checkOut, nights };
};

const overlapFilter = (checkIn, checkOut) => ({ checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } });

const findConflicts = (roomId, checkIn, checkOut, excludeBookingId) => Booking.find({
  roomId,
  status: { $in: ACTIVE_STATUSES },
  ...overlapFilter(checkIn, checkOut),
  ...(excludeBookingId ? { _id: { $ne: excludeBookingId } } : {}),
});

const findAvailableRooms = async (checkIn, checkOut, { capacity, roomType } = {}) => {
  const conflicting = await Booking.find({
    itemType: 'Room',
    status: { $in: ACTIVE_STATUSES },
    ...overlapFilter(checkIn, checkOut),
  }).select('roomId');
  const bookedIds = conflicting.map(b => b.roomId).filter(Boolean);
  const query = {
    _id: { $nin: bookedIds },
    isMaintenanceBlocked: { $ne: true },
    status: { $nin: ['Out of Order', 'Under Maintenance'] },
  };
  if (capacity) query.capacity = { $gte: Number(capacity) };
  if (roomType) query.roomType = roomType;
  return Room.find(query).sort({ basePricePerNight: 1 });
};

// Price for a stay: nightly price (weekends and seasons) summed per night.
const priceStay = (room, checkIn, nights) => {
  let total = 0;
  for (let i = 0; i < nights; i += 1) {
    total += room.getCurrentPrice(new Date(checkIn.getTime() + i * DAY_MS));
  }
  return Math.round(total * 100) / 100;
};

module.exports = { ACTIVE_STATUSES, parseStay, parseDay, findConflicts, findAvailableRooms, priceStay, overlapFilter, startOfUtcDay, DAY_MS };
