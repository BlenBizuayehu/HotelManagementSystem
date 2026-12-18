// Sample data for the demo. Dates are relative to "now" so the dashboard always looks current.
const U = (id) => `https://images.unsplash.com/photo-${id}?q=80&w=1200&auto=format&fit=crop`;
const daysFromNow = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };

const shifts = [
  { name: 'Morning Shift', startTime: '06:00', endTime: '14:00', color: '#F59E0B' },
  { name: 'Evening Shift', startTime: '14:00', endTime: '22:00', color: '#3B82F6' },
  { name: 'Night Shift', startTime: '22:00', endTime: '06:00', color: '#6366F1' },
];

const rooms = [
  { name: 'Garden Standard', roomNumber: '101', roomType: 'Standard', description: 'A calm, light-filled room overlooking the hotel gardens with a queen bed and work desk.', basePricePerNight: 95, capacity: 2, capacityType: 'Double', amenities: ['Wi-Fi', 'Air conditioning', 'Smart TV', 'Coffee machine'], imageUrls: [U('1566665797739-1674de7a421a')] },
  { name: 'Twin Standard', roomNumber: '102', roomType: 'Standard', description: 'Two comfortable single beds, ideal for colleagues or friends travelling together.', basePricePerNight: 95, capacity: 2, capacityType: 'Twin', amenities: ['Wi-Fi', 'Air conditioning', 'Smart TV'], imageUrls: [U('1631049307264-da0ec9d70304')] },
  { name: 'Deluxe City View', roomNumber: '201', roomType: 'Deluxe', description: 'Spacious deluxe room on a high floor with a king bed and panoramic city views.', basePricePerNight: 140, capacity: 2, capacityType: 'Double', amenities: ['Wi-Fi', 'Air conditioning', 'Mini bar', 'City view', 'Rain shower'], imageUrls: [U('1618773928121-c32242e63f39')] },
  { name: 'Deluxe Balcony', roomNumber: '202', roomType: 'Deluxe', description: 'A deluxe room with a private balcony, seating area and complimentary breakfast.', basePricePerNight: 155, capacity: 3, capacityType: 'Triple', amenities: ['Wi-Fi', 'Balcony', 'Mini bar', 'Breakfast included'], imageUrls: [U('1590490360182-c33d57733427')] },
  { name: 'Family Room', roomNumber: '301', roomType: 'Family', description: 'Two connected sleeping areas with space for the whole family and a children\'s welcome pack.', basePricePerNight: 190, capacity: 4, capacityType: 'Family', amenities: ['Wi-Fi', 'Two bathrooms', 'Kids welcome pack', 'Smart TV'], imageUrls: [U('1582719478250-c89cae4dc85b')] },
  { name: 'Executive Suite', roomNumber: '401', roomType: 'Executive', description: 'A suite with a separate lounge, executive desk and access to the private business lounge.', basePricePerNight: 260, capacity: 2, capacityType: 'Double', amenities: ['Wi-Fi', 'Lounge access', 'Work desk', 'Espresso machine', 'Bathtub'], imageUrls: [U('1578683010236-d716f9a3f461')] },
  { name: 'Junior Suite', roomNumber: '402', roomType: 'Suite', description: 'An elegant open-plan suite with a king bed, sitting area and soaking tub.', basePricePerNight: 230, capacity: 3, capacityType: 'Triple', amenities: ['Wi-Fi', 'Soaking tub', 'Mini bar', 'Sitting area'], imageUrls: [U('1595576508898-0ad5c879a061')] },
  { name: 'Presidential Suite', roomNumber: '501', roomType: 'Presidential', description: 'Our signature top-floor suite with two bedrooms, a dining room and a private terrace.', basePricePerNight: 520, capacity: 4, capacityType: 'Quad', amenities: ['Wi-Fi', 'Private terrace', 'Butler service', 'Dining room', 'Jacuzzi'], imageUrls: [U('1540518614846-7eded433c457')] },
];

const services = [
  { name: 'Signature Massage', description: 'A 60 minute full-body massage with warm aromatic oils.', category: 'Spa & Wellness', price: 80, duration: 60, imageUrls: [U('1544161515-4ab6ce6db874')] },
  { name: 'Fitness Centre', description: 'Fully equipped gym with cardio, free weights and optional personal training.', category: 'Gym', price: 0, duration: 60, imageUrls: [U('1534438327276-14e5300c3a48')] },
  { name: 'Rooftop Dining', description: 'Seasonal tasting menu served on our rooftop with views over the city.', category: 'Dining', price: 55, duration: 90, imageUrls: [U('1414235077428-338989a2e8c0')] },
  { name: 'Conference Hall', description: 'A 100-seat hall with projector, sound system and catering for events and meetings.', category: 'Meetings & Events', price: 400, duration: 240, imageUrls: [U('1519167758481-83f550bb49b3')] },
];

const employees = [
  { name: 'Selam Tesfaye', role: 'Manager', department: 'Front Office', salary: 3200, contactInfo: { email: 'selam@elysian.example', phone: '+251 911 000 101' } },
  { name: 'Daniel Bekele', role: 'Staff', department: 'Front Office', salary: 1800, contactInfo: { email: 'daniel@elysian.example', phone: '+251 911 000 102' } },
  { name: 'Hanna Girma', role: 'Staff', department: 'Housekeeping', salary: 1500, contactInfo: { email: 'hanna@elysian.example', phone: '+251 911 000 103' } },
  { name: 'Yonas Alemu', role: 'Staff', department: 'Food & Beverage', salary: 1650, contactInfo: { email: 'yonas@elysian.example', phone: '+251 911 000 104' } },
  { name: 'Meron Haile', role: 'Staff', department: 'Spa & Wellness', salary: 1700, contactInfo: { email: 'meron@elysian.example', phone: '+251 911 000 105' } },
  { name: 'Abel Kebede', role: 'Staff', department: 'Maintenance', salary: 1550, contactInfo: { email: 'abel@elysian.example', phone: '+251 911 000 106' } },
];

const inventory = [
  { name: 'Bath towels', category: 'Linen', unit: 'pieces', stock: 240, reorderThreshold: 80, pricePerUnit: 6.5, location: 'Linen room' },
  { name: 'Bed sheets (queen)', category: 'Linen', unit: 'sets', stock: 60, reorderThreshold: 40, pricePerUnit: 18, location: 'Linen room' },
  { name: 'Shampoo bottles', category: 'Amenities', unit: 'pieces', stock: 35, reorderThreshold: 100, pricePerUnit: 0.8, location: 'Store A' },
  { name: 'Coffee capsules', category: 'Food & Beverage', unit: 'boxes', stock: 22, reorderThreshold: 15, pricePerUnit: 9, location: 'Kitchen store' },
  { name: 'Cleaning solution', category: 'Cleaning', unit: 'liters', stock: 0, reorderThreshold: 20, pricePerUnit: 4.2, location: 'Store B' },
  { name: 'Light bulbs (LED)', category: 'Maintenance', unit: 'pieces', stock: 120, reorderThreshold: 30, pricePerUnit: 2.5, location: 'Maintenance room' },
];

const testimonials = [
  { name: 'Marta K.', location: 'Addis Ababa', rating: 5, comment: 'Spotless room, warm staff and the best rooftop dinner I have had in years.' },
  { name: 'James R.', location: 'London', rating: 5, comment: 'Booking was effortless and the executive suite was perfect for a work trip.' },
  { name: 'Aisha M.', location: 'Nairobi', rating: 4, comment: 'Lovely spa and very friendly service. Breakfast could start a little earlier.' },
];

const spaAppointments = [
  { service: 'Signature Massage', guestName: 'Marta K.', time: '10:00', status: 'Confirmed' },
  { service: 'Fitness Centre', guestName: 'James R.', time: '07:30', status: 'Completed' },
  { service: 'Signature Massage', guestName: 'Aisha M.', time: '15:00', status: 'Confirmed' },
];

const guests = [
  { firstName: 'Marta', lastName: 'Kebede', email: 'marta.kebede@example.com', phone: '+251 911 200 001', loyaltyTier: 'Gold' },
  { firstName: 'James', lastName: 'Rogers', email: 'james.rogers@example.com', phone: '+44 7700 900123', loyaltyTier: 'Silver' },
  { firstName: 'Aisha', lastName: 'Mohamed', email: 'aisha.mohamed@example.com', phone: '+254 712 000 456', loyaltyTier: 'Bronze' },
  { firstName: 'Liam', lastName: 'Chen', email: 'liam.chen@example.com', phone: '+1 415 555 0134', loyaltyTier: 'Bronze' },
];

// Bookings reference rooms by room number; the seeder fills in the room ids.
// [guest index, room number, check-in offset (days), nights, status, payment status, guests]
const bookingPlans = [
  [0, '201', -2, 4, 'Checked In', 'Partial', 2],
  [1, '401', -1, 3, 'Checked In', 'Paid', 1],
  [2, '202', 2, 3, 'Confirmed', 'Pending', 2],
  [3, '301', 5, 4, 'Confirmed', 'Partial', 4],
  [0, '101', -20, 2, 'Checked Out', 'Paid', 2],
  [1, '402', -14, 3, 'Checked Out', 'Paid', 2],
  [2, '102', -9, 2, 'Checked Out', 'Paid', 2],
  [3, '501', 12, 2, 'Pending', 'Pending', 3],
];

module.exports = { daysFromNow, shifts, rooms, services, employees, inventory, testimonials, spaAppointments, guests, bookingPlans };
