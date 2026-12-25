
const Guest = require('../models/Guest');
const Booking = require('../models/Booking');
const AuditLog = require('../models/AuditLog');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Fields staff can set on a guest profile. Loyalty points, statistics and membership
// numbers are managed by the system.
const GUEST_FIELDS = ['firstName', 'lastName', 'email', 'phone', 'dateOfBirth', 'nationality', 'idType', 'idNumber', 'address', 'preferences', 'emailNotifications', 'smsNotifications', 'marketingEmails', 'status', 'notes'];
const pickGuestFields = (body = {}) => {
    const data = {};
    for (const field of GUEST_FIELDS) if (body[field] !== undefined) data[field] = body[field];
    return data;
};

const logAudit = async (userId, username, role, action, entityType, entityId, changes = {}, status = 'Success') => {
    try {
        await AuditLog.create({ userId, username, role, action, entityType, entityId, changes, status, timestamp: new Date() });
    } catch (err) {
        console.error('Audit log error:', err);
    }
};

exports.getGuests = async (req, res) => {
    try {
        const { search, loyaltyTier, status } = req.query;
        const query = {};
        
        if (loyaltyTier) query.loyaltyTier = loyaltyTier;
        if (status) query.status = status;
        if (search) {
            const pattern = new RegExp(escapeRegex(String(search).slice(0, 60)), 'i');
            query.$or = [{ firstName: pattern }, { lastName: pattern }, { email: pattern }, { phone: pattern }];
        }
        
        const guests = await Guest.find(query).sort({ createdAt: -1 });
        res.json(guests);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.getGuest = async (req, res) => {
    try {
        const guest = await Guest.findById(req.params.id);
        if (!guest) return res.status(404).json({ message: 'Guest not found' });
        
        // Get booking history
        const bookings = await Booking.find({ guestId: guest._id })
            .populate('roomId', 'name roomNumber roomType')
            .sort({ createdAt: -1 })
            .limit(10);
        
        res.json({ guest, recentBookings: bookings });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.createGuest = async (req, res) => {
    try {
        const data = pickGuestFields(req.body);
        if (!data.firstName || !data.lastName || !data.email || !data.phone) {
            return res.status(400).json({ message: 'First name, last name, email and phone are required.' });
        }
        const guest = await Guest.create(data);
        await logAudit(req.user?._id, req.user?.username, req.user?.role, 'CREATE_GUEST', 'Guest', guest._id, {}, 'Success');
        res.status(201).json(guest);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.updateGuest = async (req, res) => {
    try {
        const guest = await Guest.findById(req.params.id);
        if (!guest) return res.status(404).json({ message: 'Guest not found' });
        guest.set(pickGuestFields(req.body));
        await guest.save();
        
        await logAudit(req.user?._id, req.user?.username, req.user?.role, 'UPDATE_GUEST', 'Guest', guest._id, {}, 'Success');
        res.json(guest);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.getGuestBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({ guestId: req.params.id })
            .populate('roomId', 'name roomNumber roomType')
            .sort({ createdAt: -1 });
        res.json(bookings);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.addLoyaltyPoints = async (req, res) => {
    try {
        const points = parseInt(req.body.points, 10);
        if (!(points > 0) || points > 100000) return res.status(400).json({ message: 'Enter a number of points between 1 and 100,000.' });
        const guest = await Guest.findById(req.params.id);
        if (!guest) return res.status(404).json({ message: 'Guest not found' });
        
        await guest.addLoyaltyPoints(points, req.body.reason);
        res.json(guest);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.redeemPoints = async (req, res) => {
    try {
        const points = parseInt(req.body.points, 10);
        if (!(points > 0)) return res.status(400).json({ message: 'Enter the number of points to redeem.' });
        const guest = await Guest.findById(req.params.id);
        if (!guest) return res.status(404).json({ message: 'Guest not found' });
        
        await guest.redeemPoints(points);
        res.json(guest);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};
