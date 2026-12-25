const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const { protect, optionalAuth, authorize } = require('../middleware/authMiddleware');
const { publicSandbox, isDemoMode } = require('../middleware/publicSandbox');
const { authLimiter, publicWriteLimiter, aiLimiter } = require('../middleware/rateLimiter');
const { validateLogin, validateBooking } = require('../middleware/validator');

const { getRooms, getRoom, createRoom, updateRoom, deleteRoom, getAvailableRooms, updateRoomStatus, updateHousekeepingStatus, addMaintenanceRequest, updateMaintenanceRequest } = require('../controllers/roomController');
const { getBookings, getBooking, createBooking, updateBookingStatus, deleteBooking, assignRoom, addServiceCharge, generateInvoice, recordPayment } = require('../controllers/bookingController');
const { getTasks, getTask, createTask, assignTask, updateTaskStatus, inspectTask, deleteTask } = require('../controllers/housekeepingController');
const { getGuests, getGuest, createGuest, updateGuest, getGuestBookings, addLoyaltyPoints, redeemPoints } = require('../controllers/guestController');
const { getOccupancyReport, getRevenueReport, getStaffPerformanceReport, getInventoryReport, getServiceUsageReport, getDashboardStats } = require('../controllers/reportController');
const { getEmployees, getEmployee, createEmployee, updateEmployee, deleteEmployee, restoreEmployee, addPerformanceReview } = require('../controllers/employeeController');
const { getInventory, getInventoryItem, createInventoryItem, updateInventoryItem, deleteInventoryItem, exportToCSV, getLowStockAlerts } = require('../controllers/inventoryController');
const { getSchedules, createSchedule, deleteSchedule } = require('../controllers/scheduleController');
const { getAppointments, createAppointment, updateAppointment } = require('../controllers/spaGymController');
const { getStatus: getAiStatus, getWelcomeMessage, getAdminInsight } = require('../controllers/geminiController');
const { getServices, getService, createService, updateService, deleteService, addReview, assignStaff } = require('../controllers/serviceController');
const { getServiceBookings, getServiceBooking, createServiceBooking, updateServiceBooking, updateServiceBookingStatus, deleteServiceBooking, getAvailableTimeSlots } = require('../controllers/serviceBookingController');
const { getShifts, getShift, createShift, updateShift, deleteShift } = require('../controllers/shiftController');
const { login, demoLogin, me, refreshToken, logout } = require('../controllers/authController');
const { getTestimonials, createTestimonial, deleteTestimonial } = require('../controllers/testimonialController');
const { getPosts, createPost, updatePost, deletePost } = require('../controllers/postController');
const { subscribe } = require('../controllers/subscriberController');
const { createPaymentIntent, confirmPayment, processRefund, calculateBookingTotal, handleWebhook } = require('../controllers/paymentController');

const MANAGEMENT = ['Admin', 'Manager'];

// Anonymous visitors of a demo deployment work in their own sandbox (no effect elsewhere).
router.use(publicSandbox);

// Health check (no secrets): is the API up and connected to the database?
router.get('/health', (req, res) => {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    const database = states[mongoose.connection.readyState] || 'unknown';
    res.status(database === 'connected' ? 200 : 503).json({ status: database === 'connected' ? 'ok' : 'degraded', database, demoMode: isDemoMode() });
});

// ---------- Public website ----------
// optionalAuth: a signed-in demo visitor browsing the website keeps seeing their own sandbox.
router.get('/rooms', optionalAuth, getRooms);
router.get('/rooms/available', optionalAuth, getAvailableRooms);
router.get('/services', optionalAuth, getServices);
router.get('/posts', optionalAuth, getPosts);
router.route('/testimonials').get(optionalAuth, getTestimonials).post(publicWriteLimiter, optionalAuth, createTestimonial);
router.post('/subscribe', publicWriteLimiter, optionalAuth, subscribe);
router.post('/bookings', publicWriteLimiter, optionalAuth, validateBooking, createBooking);
router.post('/service-bookings', publicWriteLimiter, optionalAuth, createServiceBooking);
router.post('/payments/calculate', calculateBookingTotal);

// ---------- Auth ----------
router.post('/auth/login', authLimiter, validateLogin, login);
router.post('/auth/demo', authLimiter, demoLogin);
router.post('/auth/refresh', authLimiter, refreshToken);
router.post('/auth/logout', protect, logout);
router.get('/auth/me', protect, me);

// ---------- Rooms ----------
router.post('/rooms', protect, authorize(...MANAGEMENT), createRoom);
router.route('/rooms/:id')
    .get(optionalAuth, getRoom)
    .put(protect, authorize(...MANAGEMENT), updateRoom)
    .delete(protect, authorize(...MANAGEMENT), deleteRoom);
router.patch('/rooms/:id/status', protect, updateRoomStatus);
router.patch('/rooms/:id/housekeeping', protect, updateHousekeepingStatus);
router.post('/rooms/:id/maintenance', protect, addMaintenanceRequest);
router.patch('/rooms/:id/maintenance/:requestId', protect, updateMaintenanceRequest);

// ---------- Bookings and front desk ----------
router.get('/bookings', protect, getBookings);
router.route('/bookings/:id').get(protect, getBooking).delete(protect, authorize(...MANAGEMENT), deleteBooking);
router.patch('/bookings/:id/status', protect, updateBookingStatus);
router.patch('/bookings/:id/assign-room', protect, assignRoom);
router.post('/bookings/:id/service-charge', protect, addServiceCharge);
router.post('/bookings/:id/payments', protect, recordPayment);
router.get('/bookings/:id/invoice', protect, generateInvoice);

// ---------- Housekeeping ----------
router.route('/housekeeping/tasks').get(protect, getTasks).post(protect, createTask);
router.route('/housekeeping/tasks/:id').get(protect, getTask).delete(protect, authorize(...MANAGEMENT), deleteTask);
router.patch('/housekeeping/tasks/:id/assign', protect, assignTask);
router.patch('/housekeeping/tasks/:id/status', protect, updateTaskStatus);
router.patch('/housekeeping/tasks/:id/inspect', protect, authorize(...MANAGEMENT), inspectTask);

// ---------- Guests ----------
router.route('/guests').get(protect, getGuests).post(protect, createGuest);
router.route('/guests/:id').get(protect, getGuest).put(protect, updateGuest);
router.get('/guests/:id/bookings', protect, getGuestBookings);
router.post('/guests/:id/loyalty/points', protect, authorize(...MANAGEMENT), addLoyaltyPoints);
router.post('/guests/:id/loyalty/redeem', protect, redeemPoints);

// ---------- Reports ----------
router.get('/reports/dashboard', protect, getDashboardStats);
router.get('/reports/occupancy', protect, authorize(...MANAGEMENT), getOccupancyReport);
router.get('/reports/revenue', protect, authorize(...MANAGEMENT), getRevenueReport);
router.get('/reports/service-usage', protect, authorize(...MANAGEMENT), getServiceUsageReport);
router.get('/reports/staff-performance', protect, authorize(...MANAGEMENT), getStaffPerformanceReport);
router.get('/reports/inventory', protect, authorize('Admin'), getInventoryReport);

// ---------- Services and content ----------
router.post('/services', protect, authorize(...MANAGEMENT), createService);
router.route('/services/:id')
    .get(protect, getService)
    .put(protect, authorize(...MANAGEMENT), updateService)
    .delete(protect, authorize(...MANAGEMENT), deleteService);
router.post('/services/:id/reviews', protect, addReview);
router.patch('/services/:id/staff', protect, authorize(...MANAGEMENT), assignStaff);

router.get('/service-bookings', protect, getServiceBookings);
router.get('/service-bookings/available-slots', protect, getAvailableTimeSlots);
router.route('/service-bookings/:id').get(protect, getServiceBooking).put(protect, updateServiceBooking).delete(protect, authorize(...MANAGEMENT), deleteServiceBooking);
router.patch('/service-bookings/:id/status', protect, updateServiceBookingStatus);

router.route('/spa-gym').get(protect, getAppointments).post(protect, createAppointment);
router.patch('/spa-gym/:id', protect, updateAppointment);

router.post('/posts', protect, authorize(...MANAGEMENT), createPost);
router.route('/posts/:id').put(protect, authorize(...MANAGEMENT), updatePost).delete(protect, authorize(...MANAGEMENT), deletePost);
router.delete('/testimonials/:id', protect, authorize(...MANAGEMENT), deleteTestimonial);

// ---------- AI assistant ----------
router.get('/gemini/status', protect, getAiStatus);
router.post('/gemini/welcome', protect, aiLimiter, getWelcomeMessage);
router.post('/gemini/insight', protect, aiLimiter, getAdminInsight);

// ---------- Staff and stock ----------
router.route('/schedules').get(protect, getSchedules).post(protect, authorize(...MANAGEMENT), createSchedule);
router.delete('/schedules/:id', protect, authorize(...MANAGEMENT), deleteSchedule);

router.route('/employees').get(protect, authorize('Admin'), getEmployees).post(protect, authorize('Admin'), createEmployee);
router.route('/employees/:id').get(protect, authorize('Admin'), getEmployee).put(protect, authorize('Admin'), updateEmployee).delete(protect, authorize('Admin'), deleteEmployee);
router.patch('/employees/:id/restore', protect, authorize('Admin'), restoreEmployee);
router.post('/employees/:id/reviews', protect, authorize('Admin'), addPerformanceReview);

router.route('/inventory').get(protect, authorize('Admin'), getInventory).post(protect, authorize('Admin'), createInventoryItem);
router.get('/inventory/alerts', protect, authorize('Admin'), getLowStockAlerts);
router.get('/inventory/export', protect, authorize('Admin'), exportToCSV);
router.route('/inventory/:id').get(protect, authorize('Admin'), getInventoryItem).patch(protect, authorize('Admin'), updateInventoryItem).delete(protect, authorize('Admin'), deleteInventoryItem);

router.route('/shifts').get(protect, getShifts).post(protect, authorize('Admin'), createShift);
router.route('/shifts/:id').get(protect, getShift).put(protect, authorize('Admin'), updateShift).delete(protect, authorize('Admin'), deleteShift);

// ---------- Online payments (Stripe, optional) ----------
router.post('/payments/intent', protect, createPaymentIntent);
router.post('/payments/confirm', protect, confirmPayment);
router.post('/payments/refund', protect, authorize('Admin'), processRefund);
// Webhook needs the raw body; see server.js
router.post('/payments/webhook', handleWebhook);

module.exports = router;
