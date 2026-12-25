// Sample data for the portfolio demo.
// Dates are relative to the moment of seeding, so arrivals, departures and in-house guests
// always line up with "today". Re-running the seeder refreshes them.
// Every record has a stable key; the seeder upserts by that key and never touches other data.

const U = (id) => `https://images.unsplash.com/photo-${id}?q=80&w=1400&auto=format&fit=crop`;
const daysFromNow = (n, hour = 12) => { const d = new Date(); d.setHours(hour, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const isoDay = (n) => { const d = daysFromNow(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const IMG = {
  garden: U('1566665797739-1674de7a421a'),
  twin: U('1631049307264-da0ec9d70304'),
  city: U('1618773928121-c32242e63f39'),
  balcony: U('1590490360182-c33d57733427'),
  family: U('1582719478250-c89cae4dc85b'),
  executive: U('1578683010236-d716f9a3f461'),
  junior: U('1595576508898-0ad5c879a061'),
  presidential: U('1540518614846-7eded433c457'),
  massage: U('1544161515-4ab6ce6db874'),
  gym: U('1534438327276-14e5300c3a48'),
  dining: U('1414235077428-338989a2e8c0'),
  conference: U('1519167758481-83f550bb49b3'),
};

const shifts = [
  { key: 'shift-morning', name: 'Morning Shift', startTime: '06:00', endTime: '14:00', description: 'Breakfast service, check-outs and room turnover.', color: '#B08D57' },
  { key: 'shift-evening', name: 'Evening Shift', startTime: '14:00', endTime: '22:00', description: 'Arrivals, turndown service and dinner.', color: '#2F4A3A' },
  { key: 'shift-night', name: 'Night Shift', startTime: '22:00', endTime: '06:00', description: 'Night audit, security and late arrivals.', color: '#3D3A35' },
];

// [roomNumber, name, type, price, capacity, capacityType, floor, view, bed, images, amenities, description]
const roomRows = [
  ['101', 'Garden Standard', 'Standard', 95, 2, 'Double', 1, 'Garden View', 'Queen', [IMG.garden, IMG.twin], ['Wi-Fi', 'Air conditioning', 'Smart TV', 'Coffee machine'], 'A calm, light-filled room overlooking the hotel gardens, with a queen bed, a writing desk and blackout curtains.'],
  ['102', 'Twin Standard', 'Standard', 95, 2, 'Twin', 1, 'Courtyard View', 'Twin Beds', [IMG.twin, IMG.garden], ['Wi-Fi', 'Air conditioning', 'Smart TV'], 'Two comfortable single beds, ideal for colleagues or friends travelling together.'],
  ['103', 'Courtyard Standard', 'Standard', 105, 2, 'Double', 1, 'Courtyard View', 'Queen', [IMG.garden, IMG.city], ['Wi-Fi', 'Air conditioning', 'Rain shower', 'Coffee machine'], 'A quiet ground-floor room opening onto the olive-tree courtyard.'],
  ['201', 'Deluxe City View', 'Deluxe', 140, 2, 'Double', 2, 'City View', 'King', [IMG.city, IMG.balcony], ['Wi-Fi', 'Air conditioning', 'Mini bar', 'City view', 'Rain shower'], 'A spacious deluxe room with a king bed and floor-to-ceiling windows over the city.'],
  ['202', 'Deluxe Balcony', 'Deluxe', 155, 3, 'Triple', 2, 'Garden View', 'King', [IMG.balcony, IMG.city], ['Wi-Fi', 'Private balcony', 'Mini bar', 'Breakfast included'], 'A deluxe room with a private balcony, a reading corner and breakfast included.'],
  ['203', 'Deluxe Corner', 'Deluxe', 165, 2, 'Double', 2, 'City View', 'King', [IMG.city, IMG.junior], ['Wi-Fi', 'Corner windows', 'Mini bar', 'Bathtub'], 'Our brightest deluxe room, with windows on two sides and a deep soaking tub.'],
  ['301', 'Family Room', 'Family', 190, 4, 'Family', 3, 'Garden View', 'King + Twin', [IMG.family, IMG.twin], ['Wi-Fi', 'Two bathrooms', 'Kids welcome pack', 'Smart TV'], 'Two connected sleeping areas with space for the whole family and a children\'s welcome pack.'],
  ['302', 'Family Garden Loft', 'Family', 205, 4, 'Family', 3, 'Garden View', 'King + Bunk Beds', [IMG.family, IMG.garden], ['Wi-Fi', 'Mezzanine', 'Kitchenette', 'Board games'], 'A split-level loft with a mezzanine bunk room that children love.'],
  ['401', 'Executive Suite', 'Executive', 260, 2, 'Double', 4, 'City View', 'King', [IMG.executive, IMG.city], ['Wi-Fi', 'Lounge access', 'Work desk', 'Espresso machine', 'Bathtub'], 'A suite with a separate lounge, an executive desk and access to the private business lounge.'],
  ['402', 'Junior Suite', 'Suite', 230, 3, 'Triple', 4, 'Garden View', 'King', [IMG.junior, IMG.balcony], ['Wi-Fi', 'Soaking tub', 'Mini bar', 'Sitting area'], 'An elegant open-plan suite with a king bed, a sitting area and a soaking tub.'],
  ['403', 'Panorama Suite', 'Suite', 290, 3, 'Triple', 4, 'Skyline View', 'King', [IMG.junior, IMG.executive], ['Wi-Fi', 'Wraparound terrace', 'Mini bar', 'Rain shower', 'Bathtub'], 'A corner suite with a wraparound terrace and sunset views across the skyline.'],
  ['501', 'Presidential Suite', 'Presidential', 520, 4, 'Quad', 5, 'Skyline View', 'Two Kings', [IMG.presidential, IMG.executive], ['Wi-Fi', 'Private terrace', 'Butler service', 'Dining room', 'Jacuzzi'], 'Our signature top-floor suite with two bedrooms, a dining room and a private terrace.'],
];

const rooms = roomRows.map(([roomNumber, name, roomType, basePricePerNight, capacity, capacityType, floor, view, bedType, imageUrls, amenities, description]) => ({
  key: `room-${roomNumber}`,
  roomNumber, name, roomType, basePricePerNight, capacity, capacityType, floor, view, bedType, imageUrls, amenities, description,
}));

// Room 203 is out of service for a plumbing repair; it shows up in maintenance and housekeeping.
const maintenance = {
  roomNumber: '203',
  issue: 'Bathroom mixer tap leaking; replacement part ordered.',
  priority: 'High',
};

const services = [
  { key: 'svc-massage', name: 'Signature Massage', description: 'A 60-minute full-body massage with warm aromatic oils and hot stones.', category: 'Spa & Wellness', price: 80, duration: 60, imageUrls: [IMG.massage] },
  { key: 'svc-hammam', name: 'Hammam Ritual', description: 'Steam, exfoliation and a clay wrap in our marble hammam, followed by mint tea.', category: 'Spa & Wellness', price: 110, duration: 90, imageUrls: [IMG.massage] },
  { key: 'svc-gym', name: 'Fitness Centre', description: 'A fully equipped gym with cardio machines, free weights and optional personal training.', category: 'Gym', price: 0, duration: 60, imageUrls: [IMG.gym] },
  { key: 'svc-dining', name: 'Rooftop Dining', description: 'A seasonal tasting menu served on the rooftop terrace with views over the city.', category: 'Dining', price: 55, duration: 90, imageUrls: [IMG.dining] },
  { key: 'svc-conference', name: 'Conference Hall', description: 'A 100-seat hall with projector, sound system and catering for events and meetings.', category: 'Meetings & Events', price: 400, duration: 240, imageUrls: [IMG.conference] },
  { key: 'svc-transfer', name: 'Airport Transfer', description: 'A private chauffeured transfer between the airport and the hotel, available around the clock.', category: 'Other', price: 45, duration: 45, imageUrls: [IMG.executive] },
];

// [key, name, role, department, salary, email, phone, rating, monthsAgoJoined]
const employeeRows = [
  ['emp-selam', 'Selam Tesfaye', 'Manager', 'Front Office', 3200, 'selam@elysian.example', '+251 911 000 101', 4.8, 40],
  ['emp-daniel', 'Daniel Bekele', 'Staff', 'Front Office', 1800, 'daniel@elysian.example', '+251 911 000 102', 4.4, 22],
  ['emp-ruth', 'Ruth Alemayehu', 'Staff', 'Front Office', 1750, 'ruth@elysian.example', '+251 911 000 107', 4.6, 9],
  ['emp-hanna', 'Hanna Girma', 'Staff', 'Housekeeping', 1500, 'hanna@elysian.example', '+251 911 000 103', 4.7, 31],
  ['emp-mekdes', 'Mekdes Tadesse', 'Staff', 'Housekeeping', 1450, 'mekdes@elysian.example', '+251 911 000 108', 4.2, 6],
  ['emp-bereket', 'Bereket Assefa', 'Manager', 'Housekeeping', 2600, 'bereket@elysian.example', '+251 911 000 109', 4.5, 27],
  ['emp-yonas', 'Yonas Alemu', 'Staff', 'Food & Beverage', 1650, 'yonas@elysian.example', '+251 911 000 104', 4.3, 15],
  ['emp-meron', 'Meron Haile', 'Staff', 'Spa & Wellness', 1700, 'meron@elysian.example', '+251 911 000 105', 4.9, 18],
  ['emp-abel', 'Abel Kebede', 'Staff', 'Maintenance', 1550, 'abel@elysian.example', '+251 911 000 106', 4.1, 12],
];

const employees = employeeRows.map(([key, name, role, department, salary, email, phone, rating, monthsAgo]) => ({
  key, name, role, department, salary,
  contactInfo: { email, phone },
  performanceMetrics: { rating, reviews: [{ reviewer: 'Selam Tesfaye', comment: 'Reliable, warm with guests and quick to help colleagues.', rating: Math.round(rating), date: daysFromNow(-30) }] },
  dateJoined: daysFromNow(-30 * monthsAgo),
  status: 'Active',
}));

// Weekly rota: [employee key, shift key for each of the next 7 days (null = day off)]
const rota = [
  ['emp-selam', ['shift-morning', 'shift-morning', 'shift-morning', 'shift-morning', 'shift-morning', null, null]],
  ['emp-daniel', ['shift-evening', 'shift-evening', null, 'shift-evening', 'shift-evening', 'shift-evening', null]],
  ['emp-ruth', ['shift-night', null, 'shift-night', 'shift-night', null, 'shift-night', 'shift-night']],
  ['emp-hanna', ['shift-morning', 'shift-morning', 'shift-morning', null, null, 'shift-morning', 'shift-morning']],
  ['emp-mekdes', [null, 'shift-morning', 'shift-morning', 'shift-morning', 'shift-morning', 'shift-morning', null]],
  ['emp-bereket', ['shift-morning', 'shift-morning', 'shift-morning', 'shift-morning', null, null, 'shift-morning']],
  ['emp-yonas', ['shift-evening', null, 'shift-evening', 'shift-evening', 'shift-evening', 'shift-evening', null]],
  ['emp-meron', ['shift-morning', 'shift-evening', null, 'shift-morning', 'shift-evening', null, 'shift-morning']],
  ['emp-abel', ['shift-morning', 'shift-morning', 'shift-morning', 'shift-morning', 'shift-morning', null, null]],
];

const inventory = [
  { key: 'inv-towels', name: 'Bath towels', category: 'Linen', unit: 'pieces', stock: 240, reorderThreshold: 80, pricePerUnit: 6.5, location: 'Linen room', supplier: { name: 'Addis Textiles', email: 'orders@addistextiles.example' } },
  { key: 'inv-sheets', name: 'Bed sheets (king)', category: 'Linen', unit: 'sets', stock: 46, reorderThreshold: 40, pricePerUnit: 18, location: 'Linen room', supplier: { name: 'Addis Textiles', email: 'orders@addistextiles.example' } },
  { key: 'inv-robes', name: 'Bathrobes', category: 'Linen', unit: 'pieces', stock: 18, reorderThreshold: 30, pricePerUnit: 22, location: 'Linen room', supplier: { name: 'Addis Textiles', email: 'orders@addistextiles.example' } },
  { key: 'inv-shampoo', name: 'Shampoo bottles', category: 'Amenities', unit: 'pieces', stock: 35, reorderThreshold: 100, pricePerUnit: 0.8, location: 'Store A', supplier: { name: 'Pure Botanics', email: 'sales@purebotanics.example' } },
  { key: 'inv-soap', name: 'Olive oil soap', category: 'Amenities', unit: 'pieces', stock: 310, reorderThreshold: 120, pricePerUnit: 0.6, location: 'Store A', supplier: { name: 'Pure Botanics', email: 'sales@purebotanics.example' } },
  { key: 'inv-coffee', name: 'Coffee capsules', category: 'Food & Beverage', unit: 'boxes', stock: 22, reorderThreshold: 15, pricePerUnit: 9, location: 'Kitchen store', supplier: { name: 'Yirgacheffe Roasters', email: 'hello@yirgaroasters.example' } },
  { key: 'inv-water', name: 'Mineral water (0.5 l)', category: 'Food & Beverage', unit: 'cases', stock: 64, reorderThreshold: 25, pricePerUnit: 7.5, location: 'Kitchen store', supplier: { name: 'Highland Springs', email: 'orders@highland.example' } },
  { key: 'inv-cleaner', name: 'Multi-surface cleaner', category: 'Cleaning', unit: 'liters', stock: 0, reorderThreshold: 20, pricePerUnit: 4.2, location: 'Store B', supplier: { name: 'CleanCo', email: 'orders@cleanco.example' } },
  { key: 'inv-bulbs', name: 'LED bulbs', category: 'Maintenance', unit: 'pieces', stock: 120, reorderThreshold: 30, pricePerUnit: 2.5, location: 'Maintenance room', supplier: { name: 'Bright Electric', email: 'sales@bright.example' } },
  { key: 'inv-mixer', name: 'Bathroom mixer taps', category: 'Maintenance', unit: 'pieces', stock: 1, reorderThreshold: 2, pricePerUnit: 64, location: 'Maintenance room', supplier: { name: 'Bright Electric', email: 'sales@bright.example' } },
];

const testimonials = [
  { key: 'tst-marta', name: 'Marta K.', location: 'Addis Ababa', rating: 5, comment: 'Spotless room, warm staff and the best rooftop dinner I have had in years.' },
  { key: 'tst-james', name: 'James R.', location: 'London', rating: 5, comment: 'Booking was effortless and the executive suite was perfect for a work trip.' },
  { key: 'tst-aisha', name: 'Aisha M.', location: 'Nairobi', rating: 4, comment: 'Lovely spa and very friendly service. Breakfast could start a little earlier.' },
  { key: 'tst-sofia', name: 'Sofia R.', location: 'Milan', rating: 5, comment: 'The Presidential Suite terrace at sunset is something I will remember for a long time.' },
];

const spaAppointments = [
  { key: 'spa-1', service: 'Signature Massage', guestName: 'Marta Kebede', time: '10:00', status: 'Confirmed' },
  { key: 'spa-2', service: 'Fitness Centre', guestName: 'James Rogers', time: '07:30', status: 'Completed' },
  { key: 'spa-3', service: 'Hammam Ritual', guestName: 'Sofia Rossi', time: '15:00', status: 'Confirmed' },
  { key: 'spa-4', service: 'Signature Massage', guestName: 'Elena Petrova', time: '17:30', status: 'Confirmed' },
];

// [key, first, last, email, phone, loyaltyPoints, city, country]
// Loyalty tiers are derived from points by the Guest model (500 Silver, 2000 Gold, 5000 Platinum).
const guestRows = [
  ['guest-marta', 'Marta', 'Kebede', 'marta.kebede@example.com', '+251 911 200 001', 2600, 'Addis Ababa', 'Ethiopia'],
  ['guest-james', 'James', 'Rogers', 'james.rogers@example.com', '+44 7700 900123', 900, 'London', 'United Kingdom'],
  ['guest-aisha', 'Aisha', 'Mohamed', 'aisha.mohamed@example.com', '+254 712 000 456', 150, 'Nairobi', 'Kenya'],
  ['guest-liam', 'Liam', 'Chen', 'liam.chen@example.com', '+1 415 555 0134', 320, 'San Francisco', 'United States'],
  ['guest-sofia', 'Sofia', 'Rossi', 'sofia.rossi@example.com', '+39 02 5555 0192', 5400, 'Milan', 'Italy'],
  ['guest-daniel', 'Daniel', 'Okafor', 'daniel.okafor@example.com', '+234 803 555 0101', 1200, 'Lagos', 'Nigeria'],
  ['guest-hana', 'Hana', 'Tanaka', 'hana.tanaka@example.com', '+81 3 5555 0147', 80, 'Tokyo', 'Japan'],
  ['guest-elena', 'Elena', 'Petrova', 'elena.petrova@example.com', '+359 2 555 0188', 2100, 'Sofia', 'Bulgaria'],
  ['guest-samuel', 'Samuel', 'Tesfaye', 'samuel.tesfaye@example.com', '+251 911 200 019', 650, 'Bahir Dar', 'Ethiopia'],
  ['guest-noah', 'Noah', 'Williams', 'noah.williams@example.com', '+61 2 5555 0110', 0, 'Sydney', 'Australia'],
];

const guests = guestRows.map(([key, firstName, lastName, email, phone, loyaltyPoints, city, country]) => ({
  key, firstName, lastName, email, phone, loyaltyPoints, pointsEarned: loyaltyPoints,
  address: { city, country },
}));

// [key, guest key, room, check-in offset (days), nights, status, payment status, guests, source]
// Checked against each other per room so no two active stays overlap.
const bookingPlans = [
  // In house now
  ['bk-01', 'guest-marta', '201', -2, 4, 'Checked In', 'Partial', 2, 'Online'],
  ['bk-02', 'guest-james', '401', -1, 3, 'Checked In', 'Paid', 1, 'Corporate'],
  ['bk-03', 'guest-sofia', '501', -3, 5, 'Checked In', 'Partial', 2, 'Phone'],
  // Departing today
  ['bk-04', 'guest-daniel', '102', -2, 2, 'Checked In', 'Paid', 2, 'Online'],
  ['bk-05', 'guest-elena', '402', -3, 3, 'Checked In', 'Partial', 2, 'OTA'],
  // Arriving today
  ['bk-06', 'guest-aisha', '202', 0, 3, 'Confirmed', 'Pending', 2, 'Online'],
  ['bk-07', 'guest-liam', '301', 0, 4, 'Confirmed', 'Partial', 4, 'Email'],
  ['bk-08', 'guest-hana', '103', 0, 2, 'Confirmed', 'Pending', 1, 'OTA'],
  // Upcoming
  ['bk-09', 'guest-samuel', '403', 3, 2, 'Confirmed', 'Partial', 2, 'Front Desk'],
  ['bk-10', 'guest-noah', '101', 5, 3, 'Pending', 'Pending', 2, 'Online'],
  ['bk-11', 'guest-marta', '501', 12, 2, 'Pending', 'Pending', 3, 'Phone'],
  ['bk-12', 'guest-james', '302', 7, 4, 'Confirmed', 'Paid', 4, 'Online'],
  // Recent stays (revenue history)
  ['bk-13', 'guest-sofia', '401', -20, 3, 'Checked Out', 'Paid', 2, 'Phone'],
  ['bk-14', 'guest-daniel', '202', -15, 2, 'Checked Out', 'Paid', 2, 'Online'],
  ['bk-15', 'guest-aisha', '102', -9, 2, 'Checked Out', 'Paid', 2, 'Online'],
  ['bk-16', 'guest-elena', '301', -26, 4, 'Checked Out', 'Paid', 4, 'OTA'],
  ['bk-17', 'guest-liam', '201', -6, 3, 'Checked Out', 'Paid', 2, 'Email'],
  ['bk-18', 'guest-hana', '402', -12, 3, 'Checked Out', 'Paid', 2, 'OTA'],
  ['bk-19', 'guest-samuel', '101', -4, 2, 'Checked Out', 'Paid', 1, 'Front Desk'],
  ['bk-20', 'guest-noah', '203', -18, 2, 'Checked Out', 'Paid', 2, 'Online'],
  // Cancelled and no-show
  ['bk-21', 'guest-james', '103', 2, 2, 'Cancelled', 'Pending', 1, 'Online'],
  ['bk-22', 'guest-noah', '302', -1, 2, 'No Show', 'Pending', 2, 'OTA'],
];

// Current state of the room board, consistent with the bookings above.
const roomState = {
  '201': { status: 'Occupied', housekeepingStatus: 'In Progress' },
  '401': { status: 'Occupied', housekeepingStatus: 'Clean' },
  '501': { status: 'Occupied', housekeepingStatus: 'Clean' },
  '102': { status: 'Occupied', housekeepingStatus: 'Clean' },
  '402': { status: 'Occupied', housekeepingStatus: 'Clean' },
  '202': { status: 'Reserved', housekeepingStatus: 'Clean' },
  '301': { status: 'Reserved', housekeepingStatus: 'Inspected' },
  '103': { status: 'Reserved', housekeepingStatus: 'Clean' },
  '203': { status: 'Under Maintenance', housekeepingStatus: 'Needs Cleaning', isMaintenanceBlocked: true },
};

// [key, room, task type, priority, status, employee key, notes]
const housekeepingTasks = [
  ['hk-1', '103', 'Inspection', 'Medium', 'Pending', 'emp-bereket', 'Final check before the afternoon arrival.'],
  ['hk-2', '101', 'Checkout Clean', 'High', 'Inspected', 'emp-hanna', 'Turned over after Samuel Tesfaye checked out.'],
  ['hk-3', '201', 'Stayover Clean', 'Medium', 'In Progress', 'emp-hanna', 'Guest asked for fresh towels and extra pillows.'],
  ['hk-4', '203', 'Maintenance Clean', 'High', 'Pending', 'emp-mekdes', 'Clean after the plumbing repair is finished.'],
  ['hk-5', '401', 'Stayover Clean', 'Low', 'Pending', 'emp-mekdes', 'Do-not-disturb until 11:00.'],
  ['hk-6', '301', 'Deep Clean', 'High', 'Completed', 'emp-hanna', 'Prepared with the kids welcome pack for the Chen family.'],
];

const serviceBookings = [
  ['sb-1', 'svc-massage', 'Marta Kebede', 'marta.kebede@example.com', 0, '10:00', 'Upcoming', 'emp-meron', 'Paid'],
  ['sb-2', 'svc-hammam', 'Sofia Rossi', 'sofia.rossi@example.com', 0, '15:00', 'Upcoming', 'emp-meron', 'Pending'],
  ['sb-3', 'svc-dining', 'James Rogers', 'james.rogers@example.com', -1, '19:30', 'Completed', 'emp-yonas', 'Paid'],
  ['sb-4', 'svc-transfer', 'Aisha Mohamed', 'aisha.mohamed@example.com', 0, '13:00', 'Upcoming', null, 'Pending'],
];

module.exports = {
  daysFromNow, isoDay,
  shifts, rooms, maintenance, services, employees, rota, inventory, testimonials,
  spaAppointments, guests, bookingPlans, roomState, housekeepingTasks, serviceBookings,
};
