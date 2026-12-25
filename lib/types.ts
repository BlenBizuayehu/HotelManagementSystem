// Shapes returned by the Elysian API (only the fields the interface uses).

export type Role = 'Admin' | 'Manager' | 'Staff';

export interface SessionUser {
  id: string;
  username: string;
  role: Role;
  displayName: string;
  isDemo: boolean;
}

export type OccupancyState = 'Occupied' | 'Departing' | 'Arriving' | 'Vacant' | 'Blocked';

export interface MaintenanceRequest {
  _id: string;
  issue: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Open' | 'In Progress' | 'Resolved' | 'Closed';
  reportedAt: string;
  resolvedAt?: string;
  notes?: string;
}

export interface Room {
  _id: string;
  demoSessionId?: string | null;
  name: string;
  roomNumber: string;
  roomType: string;
  description: string;
  basePricePerNight: number;
  capacity: number;
  capacityType?: string;
  imageUrls: string[];
  amenities: string[];
  floor?: number;
  view?: string;
  bedType?: string;
  averageRating?: number;
  isBookable?: boolean;
  // staff-only
  status?: string;
  housekeepingStatus?: string;
  isMaintenanceBlocked?: boolean;
  maintenanceRequests?: MaintenanceRequest[];
  weekendMultiplier?: number;
  smokingAllowed?: boolean;
  petFriendly?: boolean;
  occupancy?: { state: OccupancyState; guestName?: string; bookingId?: string; bookingReference?: string; checkOut?: string };
  // availability search
  nights?: number;
  stayTotal?: number;
  currentPricePerNight?: number;
}

export type BookingStatus = 'Pending' | 'Confirmed' | 'Checked In' | 'Checked Out' | 'Cancelled' | 'No Show';

export interface Payment {
  _id?: string;
  amount: number;
  method: string;
  reference?: string;
  paidAt: string;
  recordedBy?: string;
}

export interface Booking {
  _id: string;
  demoSessionId?: string | null;
  bookingReference: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestId?: { _id: string; firstName: string; lastName: string; email: string; loyaltyTier?: string } | string | null;
  numberOfGuests: number;
  itemName: string;
  itemType: 'Room' | 'Service';
  roomId?: { _id: string; name: string; roomNumber: string; roomType: string } | string | null;
  roomNumber?: string;
  roomType?: string;
  checkIn: string;
  checkOut: string;
  checkInTime?: string;
  checkOutTime?: string;
  nights?: number;
  status: BookingStatus;
  bookingSource: string;
  basePricePerNight: number;
  totalRoomCost: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  depositAmount?: number;
  balanceAmount?: number;
  paymentStatus: 'Pending' | 'Partial' | 'Paid' | 'Refunded';
  payments?: Payment[];
  additionalServices?: Array<{ serviceName: string; quantity: number; unitPrice: number; totalPrice: number; date?: string }>;
  restaurantCharges?: number;
  minibarCharges?: number;
  parkingCharges?: number;
  otherCharges?: number;
  specialRequests?: string;
  cancellationReason?: string;
  invoiceNumber?: string;
  createdAt: string;
}

export interface Invoice {
  invoiceNumber: string;
  isProforma: boolean;
  bookingReference: string;
  status: BookingStatus;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomNumber?: string;
  roomType?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  items: Array<{ description: string; quantity: number; unitPrice: number; total: number }>;
  subtotal: number;
  discounts: number;
  taxRate: number;
  tax: number;
  total: number;
  payments: Payment[];
  amountPaid: number;
  balanceDue: number;
  paymentStatus: string;
  currency: string;
  generatedAt: string;
}

export interface Guest {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality?: string;
  idType?: string;
  idNumber?: string;
  address?: { street?: string; city?: string; country?: string };
  preferences?: { roomType?: string; bedType?: string; specialRequests?: string };
  loyaltyPoints: number;
  loyaltyTier: string;
  membershipNumber?: string;
  totalBookings: number;
  totalNights: number;
  totalSpent: number;
  lastVisitDate?: string;
  status: 'Active' | 'Inactive' | 'Blacklisted';
  tags?: string[];
  notes?: string;
}

export interface HousekeepingTask {
  _id: string;
  roomId?: { _id: string; name: string; roomNumber: string } | null;
  roomNumber: string;
  taskType: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Pending' | 'In Progress' | 'Completed' | 'Inspected' | 'Failed';
  assignedTo?: { _id: string; name: string } | null;
  scheduledFor: string;
  startedAt?: string;
  completedAt?: string;
  notes?: string;
  inspectionNotes?: string;
}

export interface Employee {
  _id: string;
  name: string;
  role: Role;
  department: string;
  salary?: number;
  contactInfo?: { email?: string; phone?: string; address?: string };
  assignedShifts?: Array<{ day: string; shift: string | Shift }>;
  performanceMetrics?: { rating: number; reviews: Array<{ reviewer: string; comment: string; rating: number; date: string }> };
  dateJoined?: string;
  status: 'Active' | 'On Leave' | 'Terminated';
  deletedAt?: string | null;
}

export interface Shift {
  _id: string;
  name: string;
  startTime: string;
  endTime: string;
  description?: string;
  isActive: boolean;
  color?: string;
}

export interface Schedule {
  _id: string;
  employeeId: { _id: string; name: string; department?: string } | null;
  date: string;
  shift: Shift | string | null;
}

export interface InventoryItem {
  _id: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  reorderThreshold: number;
  pricePerUnit?: number;
  location?: string;
  supplier?: { name?: string; contact?: string; email?: string };
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  lastRestockDate?: string;
}

export interface Service {
  _id: string;
  name: string;
  description: string;
  category: 'Spa & Wellness' | 'Gym' | 'Dining' | 'Meetings & Events' | 'Other';
  price: number;
  duration: number;
  isAvailable: boolean;
  imageUrls: string[];
  averageRating?: number;
}

export interface ServiceBooking {
  _id: string;
  service: Service | string | null;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  bookingDate: string;
  bookingTime: string;
  duration: number;
  assignedStaff?: { _id: string; name: string } | string | null;
  status: 'Upcoming' | 'Completed' | 'Cancelled' | 'No-Show';
  notes?: string;
  totalPrice: number;
  paymentStatus: 'Pending' | 'Paid' | 'Refunded';
}

export interface SpaGymAppointment {
  _id: string;
  service: string;
  guestName: string;
  time: string;
  status: 'Confirmed' | 'Completed';
}

export interface Post {
  _id: string;
  title: string;
  content: string;
  author: string;
  imageUrl: string;
  isFeatured?: boolean;
  createdAt: string;
}

export interface Testimonial {
  _id: string;
  name: string;
  location: string;
  rating: number;
  comment: string;
  avatarUrl?: string;
  createdAt?: string;
}

export interface DashboardStats {
  todayCheckIns: number;
  todayCheckOuts: number;
  currentOccupancy: number;
  occupiedRooms?: number;
  blockedRooms?: number;
  totalRooms: number;
  availableRooms: number;
  occupancyRate: string | number;
  pendingBookings: number;
  todayRevenue: number;
  lowStockItems: number;
  pendingHousekeeping: number;
}
