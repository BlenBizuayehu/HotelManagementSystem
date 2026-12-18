const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Load env vars
dotenv.config();

const User = require('./models/User');
const Post = require('./models/Post');
const Room = require('./models/Room');
const Service = require('./models/Service');
const Employee = require('./models/Employee');
const Shift = require('./models/Shift');
const InventoryItem = require('./models/InventoryItem');
const Testimonial = require('./models/Testimonial');
const SpaGymAppointment = require('./models/SpaGymAppointment');
const Guest = require('./models/Guest');
const Booking = require('./models/Booking');

const users = require('./data/users');
const posts = require('./data/posts');
const demo = require('./data/demoData');

// Collections this script owns. Re-running it replaces their contents.
const collections = [User, Post, Room, Service, Employee, Shift, InventoryItem, Testimonial, SpaGymAppointment, Guest, Booking];

const clearAll = async () => {
  for (const model of collections) await model.deleteMany();
};

const buildBooking = (plan, guests, rooms, index) => {
  const [guestIdx, roomNumber, startOffset, nights, status, paymentStatus, numberOfGuests] = plan;
  const guest = guests[guestIdx];
  const room = rooms.find(r => r.roomNumber === roomNumber);
  const checkIn = demo.daysFromNow(startOffset);
  const checkOut = demo.daysFromNow(startOffset + nights);
  const totalRoomCost = room.basePricePerNight * nights;
  const taxAmount = Math.round(totalRoomCost * 0.1 * 100) / 100;
  const totalAmount = totalRoomCost + taxAmount;
  const serial = String(index + 1).padStart(4, '0');
  const invoiced = ['Confirmed', 'Checked In', 'Checked Out'].includes(status);
  return {
    // Explicit references: the model derives these from the clock, which collides in a batch insert.
    bookingReference: `BK-DEMO-${serial}`,
    ...(invoiced ? { invoiceNumber: `INV-DEMO-${serial}` } : {}),
    guestName: `${guest.firstName} ${guest.lastName}`,
    guestEmail: guest.email,
    guestPhone: guest.phone,
    guestId: guest._id,
    numberOfGuests,
    itemName: room.name,
    itemType: 'Room',
    roomId: room._id,
    roomNumber: room.roomNumber,
    roomType: room.roomType,
    checkIn,
    checkOut,
    nights,
    status,
    bookingSource: guestIdx % 2 === 0 ? 'Online' : 'Front Desk',
    basePricePerNight: room.basePricePerNight,
    totalRoomCost,
    taxAmount,
    totalAmount,
    depositAmount: paymentStatus === 'Paid' ? totalAmount : paymentStatus === 'Partial' ? Math.round(totalAmount / 2) : 0,
    paymentStatus,
    paymentMethod: 'Card',
  };
};

const importData = async () => {
  try {
    await clearAll();

    await User.create(users);
    await Post.create(posts);
    await Shift.create(demo.shifts);
    const rooms = await Room.create(demo.rooms);
    await Service.create(demo.services);
    await Employee.create(demo.employees);
    await InventoryItem.create(demo.inventory);
    await Testimonial.create(demo.testimonials);
    await SpaGymAppointment.create(demo.spaAppointments);
    const guests = await Guest.create(demo.guests);
    await Booking.create(demo.bookingPlans.map((plan, i) => buildBooking(plan, guests, rooms, i)));

    // Reflect current stays on the room board.
    const occupied = demo.bookingPlans.filter(p => p[4] === 'Checked In').map(p => p[1]);
    await Room.updateMany({ roomNumber: { $in: occupied } }, { status: 'Occupied' });

    console.log('Demo data imported: users, rooms, services, staff, inventory, guests, bookings and more.');
    const generated = users.generatedPasswords || {};
    Object.keys(generated).forEach(name => {
      console.log(`Generated password for "${name}": ${generated[name]}  (shown once, save it now)`);
    });
    console.log('Public read-only demo login: demo / Demo@1234');
    process.exit();
  } catch (error) {
    console.error(`Error seeding data: ${error}`);
    process.exit(1);
  }
};

const destroyData = async () => {
  try {
    await clearAll();
    console.log('All seeded collections have been emptied.');
    process.exit();
  } catch (error) {
    console.error(`Error destroying data: ${error}`);
    process.exit(1);
  }
};

connectDB();

// node seeder.js      -> import demo data (replaces existing data in the collections above)
// node seeder.js -d   -> empty those collections
if (process.argv[2] === '-d') {
  destroyData();
} else {
  importData();
}
