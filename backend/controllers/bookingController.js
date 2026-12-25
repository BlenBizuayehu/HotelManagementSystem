const Booking = require('../models/Booking');
const Room = require('../models/Room');
const Guest = require('../models/Guest');
const HousekeepingTask = require('../models/HousekeepingTask');
const AuditLog = require('../models/AuditLog');
const { saveUnlessShared } = require('../utils/demoSandbox');
const { parseStay, findConflicts, priceStay, startOfUtcDay, DAY_MS } = require('../services/availability');

const logAudit = async (req, action, entityId, changes = {}, status = 'Success') => {
    try {
        await AuditLog.create({
            userId: req.user?._id,
            username: req.user?.username || 'website',
            role: req.user?.role || 'Guest',
            action,
            entityType: 'Booking',
            entityId,
            changes,
            status,
            timestamp: new Date()
        });
    } catch (err) {
        console.error('Audit log error:', err.message);
    }
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Allowed status changes. Anything else is refused with a clear message.
const TRANSITIONS = {
    'Pending': ['Confirmed', 'Cancelled'],
    'Confirmed': ['Checked In', 'Cancelled', 'No Show'],
    'Checked In': ['Checked Out'],
    'Checked Out': [],
    'Cancelled': [],
    'No Show': [],
};

exports.getBookings = async (req, res) => {
    try {
        const { status, guestEmail, roomId, from, to, search, limit } = req.query;
        const query = {};
        if (status) query.status = { $in: String(status).split(',') };
        if (guestEmail) query.guestEmail = String(guestEmail).toLowerCase();
        if (roomId) query.roomId = roomId;
        if (from || to) {
            // Stays overlapping the [from, to] window
            if (to) query.checkIn = { $lte: new Date(to) };
            if (from) query.checkOut = { $gte: new Date(from) };
        }
        if (search) {
            const pattern = new RegExp(escapeRegex(search), 'i');
            query.$or = [{ guestName: pattern }, { guestEmail: pattern }, { bookingReference: pattern }, { roomNumber: pattern }];
        }

        const bookings = await Booking.find(query)
            .populate('roomId', 'name roomNumber roomType')
            .populate('guestId', 'firstName lastName email loyaltyTier')
            .sort({ checkIn: -1 })
            .limit(Math.min(Number(limit) || 500, 1000));
        res.json(bookings);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.getBooking = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id)
            .populate('roomId')
            .populate('guestId')
            .populate('corporateAccount');
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        res.json(booking);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// POST /bookings
// Public website: creates a Pending online reservation. Only the fields below are read;
// status, prices, payments and discounts are always decided by the server.
// Signed-in staff (front desk) may also set status Confirmed and the booking source.
exports.createBooking = async (req, res) => {
    try {
        const body = req.body || {};
        const isStaff = Boolean(req.user);

        if (!body.roomId) return res.status(400).json({ message: 'Please choose a room.' });
        const room = await Room.findById(body.roomId);
        if (!room) return res.status(404).json({ message: 'Room not found' });
        if (room.isMaintenanceBlocked || ['Out of Order', 'Under Maintenance'].includes(room.status)) {
            return res.status(400).json({ message: 'This room is closed for maintenance. Please choose another room.' });
        }

        const stay = parseStay(body.checkIn, body.checkOut);
        if (stay.error) return res.status(400).json({ message: stay.error });

        const numberOfGuests = Math.max(1, parseInt(body.numberOfGuests, 10) || 1);
        if (numberOfGuests > room.capacity) {
            return res.status(400).json({ message: `${room.name} sleeps up to ${room.capacity} guests.` });
        }

        const conflicts = await findConflicts(room._id, stay.checkIn, stay.checkOut);
        if (conflicts.length > 0) {
            return res.status(409).json({ message: 'Sorry, this room was just booked for those dates. Please choose other dates or another room.' });
        }

        const guestEmail = String(body.guestEmail).toLowerCase();
        const guestName = String(body.guestName).trim();

        // Find or create the guest profile
        let guest = await Guest.findOne({ email: guestEmail });
        if (!guest) {
            const [firstName, ...rest] = guestName.split(/\s+/);
            guest = await Guest.create({
                firstName: firstName || guestName,
                lastName: rest.join(' ') || '-',
                email: guestEmail,
                phone: String(body.guestPhone).trim(),
            });
        }

        const totalRoomCost = priceStay(room, stay.checkIn, stay.nights);
        const status = isStaff && body.status === 'Confirmed' ? 'Confirmed' : 'Pending';
        const allowedSources = ['Front Desk', 'Phone', 'Email', 'Corporate', 'OTA', 'Online'];
        const bookingSource = isStaff && allowedSources.includes(body.bookingSource) ? body.bookingSource : 'Online';

        const booking = new Booking({
            guestName,
            guestEmail,
            guestPhone: String(body.guestPhone).trim(),
            guestId: guest._id,
            numberOfGuests,
            itemName: room.name,
            itemType: 'Room',
            roomId: room._id,
            roomNumber: room.roomNumber,
            roomType: room.roomType,
            checkIn: stay.checkIn,
            checkOut: stay.checkOut,
            status,
            bookingSource,
            basePricePerNight: Math.round((totalRoomCost / stay.nights) * 100) / 100,
            totalRoomCost,
            totalAmount: 0,
            specialRequests: body.specialRequests ? String(body.specialRequests).slice(0, 500) : undefined,
            cancellationDeadline: new Date(stay.checkIn.getTime() - 2 * DAY_MS),
        });
        booking.calculateTotal();
        const saved = await booking.save();

        // Guest statistics (left unchanged for protected sample guests in the demo)
        guest.totalBookings = (guest.totalBookings || 0) + 1;
        guest.lastBookingDate = new Date();
        await saveUnlessShared(guest);

        await logAudit(req, 'CREATE_BOOKING', saved._id);
        res.status(201).json(saved);
    } catch (err) {
        await logAudit(req, 'CREATE_BOOKING', null, { error: err.message }, 'Failure');
        res.status(err.status || 400).json({ message: err.message });
    }
};

const markRoom = async (roomId, changes) => {
    if (!roomId) return null;
    const room = await Room.findById(roomId);
    if (!room) return null;
    Object.assign(room, changes);
    return saveUnlessShared(room);
};

exports.updateBookingStatus = async (req, res) => {
    try {
        const { status, roomId, cancellationReason } = req.body;
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });

        const oldStatus = booking.status;
        if (status === oldStatus) return res.json(booking);
        const allowed = TRANSITIONS[oldStatus] || [];
        if (!allowed.includes(status)) {
            return res.status(400).json({
                message: allowed.length
                    ? `A ${oldStatus.toLowerCase()} booking can move to: ${allowed.join(', ')}.`
                    : `This booking is already ${oldStatus.toLowerCase()} and cannot be changed.`,
            });
        }

        const today = startOfUtcDay(new Date());

        if (status === 'Checked In') {
            if (startOfUtcDay(booking.checkIn) > today) {
                return res.status(400).json({ message: 'Guests can be checked in from their arrival date.' });
            }
            if (roomId && String(roomId) !== String(booking.roomId)) {
                const room = await Room.findById(roomId);
                if (!room) return res.status(404).json({ message: 'Room not found' });
                const conflicts = await findConflicts(room._id, booking.checkIn, booking.checkOut, booking._id);
                if (conflicts.length) return res.status(409).json({ message: `Room ${room.roomNumber} is not free for this stay.` });
                booking.roomId = room._id;
                booking.roomNumber = room.roomNumber;
                booking.itemName = room.name;
            }
            if (!booking.roomId) return res.status(400).json({ message: 'Assign a room before checking in.' });
            booking.checkInTime = new Date();
            booking.checkedInBy = req.user._id;
            await markRoom(booking.roomId, { status: 'Occupied', currentBooking: booking._id });
        }

        if (status === 'Checked Out') {
            booking.checkOutTime = new Date();
            booking.checkedOutBy = req.user._id;
            booking.lateCheckOut = startOfUtcDay(booking.checkOut) < today;
            booking.calculateTotal();
            booking.invoiceGenerated = true;
            booking.invoiceGeneratedAt = new Date();

            if (booking.roomId) {
                const room = await Room.findById(booking.roomId);
                if (room) {
                    room.status = 'Cleaning';
                    room.housekeepingStatus = 'Needs Cleaning';
                    room.currentBooking = null;
                    room.totalBookings = (room.totalBookings || 0) + 1;
                    room.totalRevenue = (room.totalRevenue || 0) + (booking.totalAmount || 0);
                    await saveUnlessShared(room);
                }
                await HousekeepingTask.create({
                    roomId: booking.roomId,
                    roomNumber: booking.roomNumber,
                    taskType: 'Checkout Clean',
                    priority: 'High',
                    scheduledFor: new Date(),
                    bookingId: booking._id,
                    guestName: booking.guestName,
                    checkoutTime: booking.checkOutTime,
                    notes: `Turn over after ${booking.guestName} checked out.`,
                });
            }

            if (booking.guestId) {
                const guest = await Guest.findById(booking.guestId);
                if (guest) {
                    const points = Math.floor(booking.totalAmount || 0);
                    guest.totalNights = (guest.totalNights || 0) + (booking.nights || 0);
                    guest.totalSpent = (guest.totalSpent || 0) + (booking.totalAmount || 0);
                    guest.lastVisitDate = new Date();
                    guest.loyaltyPoints = (guest.loyaltyPoints || 0) + points; // 1 point per dollar
                    guest.pointsEarned = (guest.pointsEarned || 0) + points;
                    await saveUnlessShared(guest);
                }
            }
        }

        if (status === 'Cancelled') {
            booking.cancelledAt = new Date();
            booking.cancelledBy = req.body.cancelledBy === 'Guest' ? 'Guest' : 'Hotel';
            booking.cancellationReason = cancellationReason ? String(cancellationReason).slice(0, 300) : undefined;
            if (oldStatus === 'Confirmed' || oldStatus === 'Pending') {
                const room = booking.roomId && await Room.findById(booking.roomId);
                if (room && String(room.currentBooking) === String(booking._id)) {
                    room.currentBooking = null;
                    if (room.status === 'Reserved') room.status = 'Available';
                    await saveUnlessShared(room);
                }
            }
        }

        if (status === 'No Show' && startOfUtcDay(booking.checkIn) > today) {
            return res.status(400).json({ message: 'A booking can only be marked as a no-show on or after the arrival date.' });
        }

        booking.status = status;
        await booking.save();

        await logAudit(req, 'UPDATE_BOOKING_STATUS', booking._id, { before: { status: oldStatus }, after: { status } });
        res.json(booking);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.assignRoom = async (req, res) => {
    try {
        const { roomId } = req.body;
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        if (['Checked Out', 'Cancelled', 'No Show'].includes(booking.status)) {
            return res.status(400).json({ message: 'Rooms can only be changed on active bookings.' });
        }

        const room = await Room.findById(roomId);
        if (!room) return res.status(404).json({ message: 'Room not found' });
        if (room.isMaintenanceBlocked) return res.status(400).json({ message: 'This room is closed for maintenance.' });
        if (room.capacity < booking.numberOfGuests) {
            return res.status(400).json({ message: `${room.name} sleeps up to ${room.capacity} guests.` });
        }

        const conflicts = await findConflicts(room._id, booking.checkIn, booking.checkOut, booking._id);
        if (conflicts.length > 0) return res.status(409).json({ message: 'Room has conflicting bookings' });

        if (booking.roomId && String(booking.roomId) !== String(room._id) && booking.status === 'Checked In') {
            await markRoom(booking.roomId, { status: 'Cleaning', housekeepingStatus: 'Needs Cleaning', currentBooking: null });
        }

        booking.roomId = room._id;
        booking.roomNumber = room.roomNumber;
        booking.roomType = room.roomType;
        booking.itemName = room.name;
        if (booking.status === 'Checked In') {
            await markRoom(room._id, { status: 'Occupied', currentBooking: booking._id });
        }
        await booking.save();

        await logAudit(req, 'ASSIGN_ROOM', booking._id, { roomId: room._id, roomNumber: room.roomNumber });
        res.json(booking);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.addServiceCharge = async (req, res) => {
    try {
        const { serviceName, serviceId, quantity, unitPrice, date, chargeType, amount } = req.body;
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        if (booking.status !== 'Checked In' && booking.status !== 'Confirmed') {
            return res.status(400).json({ message: 'Charges can be added to confirmed or in-house bookings.' });
        }

        const value = Number(amount);
        const chargeFields = { restaurant: 'restaurantCharges', minibar: 'minibarCharges', parking: 'parkingCharges', other: 'otherCharges' };
        if (chargeFields[chargeType]) {
            if (!(value > 0) || value > 10000) return res.status(400).json({ message: 'Enter an amount between 0 and 10,000.' });
            booking[chargeFields[chargeType]] = (booking[chargeFields[chargeType]] || 0) + value;
        } else if (serviceName) {
            const qty = Math.max(1, parseInt(quantity, 10) || 1);
            const price = Number(unitPrice) || 0;
            if (price < 0 || price > 10000) return res.status(400).json({ message: 'Enter a valid unit price.' });
            booking.additionalServices.push({
                serviceName: String(serviceName).slice(0, 100),
                serviceId,
                quantity: qty,
                unitPrice: price,
                totalPrice: Math.round(price * qty * 100) / 100,
                date: date ? new Date(date) : new Date()
            });
        } else {
            return res.status(400).json({ message: 'Choose a charge type.' });
        }

        booking.calculateTotal();
        updatePaymentStatus(booking);
        await booking.save();
        res.json(booking);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

const updatePaymentStatus = (booking) => {
    const paid = (booking.payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
    booking.depositAmount = Math.round(paid * 100) / 100;
    booking.balanceAmount = Math.round(((booking.totalAmount || 0) - paid) * 100) / 100;
    if (paid <= 0) booking.paymentStatus = 'Pending';
    else if (paid + 0.005 >= booking.totalAmount) { booking.paymentStatus = 'Paid'; booking.paidAt = booking.paidAt || new Date(); }
    else booking.paymentStatus = 'Partial';
};

// POST /bookings/:id/payments  { amount, method, reference }
exports.recordPayment = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        if (['Cancelled', 'No Show'].includes(booking.status)) {
            return res.status(400).json({ message: 'Payments cannot be recorded on cancelled bookings.' });
        }
        booking.calculateTotal();
        const paid = (booking.payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
        const balance = Math.round((booking.totalAmount - paid) * 100) / 100;
        const amount = Math.round(Number(req.body.amount) * 100) / 100;
        const methods = ['Cash', 'Card', 'Online', 'Corporate Account', 'Loyalty Points'];
        const method = methods.includes(req.body.method) ? req.body.method : null;

        if (!method) return res.status(400).json({ message: 'Choose a payment method.' });
        if (!(amount > 0)) return res.status(400).json({ message: 'Enter an amount greater than zero.' });
        if (balance <= 0) return res.status(400).json({ message: 'This booking is already paid in full.' });
        if (amount > balance + 0.01) return res.status(400).json({ message: `The outstanding balance is ${balance.toFixed(2)}.` });

        booking.payments.push({
            amount,
            method,
            reference: req.body.reference ? String(req.body.reference).slice(0, 80) : undefined,
            paidAt: new Date(),
            recordedBy: req.user.displayName || req.user.username,
        });
        booking.paymentMethod = method;
        updatePaymentStatus(booking);
        await booking.save();

        await logAudit(req, 'RECORD_PAYMENT', booking._id, { amount, method });
        res.status(201).json(booking);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.generateInvoice = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id).populate('guestId');
        if (!booking) return res.status(404).json({ message: 'Booking not found' });

        // Recalculate in memory; reading an invoice does not change the booking.
        booking.calculateTotal();
        const nights = booking.nights || Math.max(1, Math.round((booking.checkOut - booking.checkIn) / DAY_MS));
        const items = [{
            description: `${booking.itemName}${booking.roomNumber ? ` (room ${booking.roomNumber})` : ''}`,
            quantity: nights,
            unitPrice: booking.basePricePerNight,
            total: booking.totalRoomCost,
        }];
        (booking.additionalServices || []).forEach(service => items.push({
            description: service.serviceName,
            quantity: service.quantity,
            unitPrice: service.unitPrice,
            total: service.totalPrice,
        }));
        [['restaurantCharges', 'Restaurant'], ['minibarCharges', 'Minibar'], ['parkingCharges', 'Parking'], ['otherCharges', 'Other charges'], ['serviceCharges', 'Service charges']]
            .forEach(([field, label]) => {
                if (booking[field] > 0) items.push({ description: label, quantity: 1, unitPrice: booking[field], total: booking[field] });
            });

        const subtotal = Math.round(items.reduce((sum, item) => sum + (item.total || 0), 0) * 100) / 100;
        const discounts = Math.round(((booking.discountAmount || 0) + (booking.corporateDiscount || 0)) * 100) / 100;
        const payments = (booking.payments || []).map(p => ({ amount: p.amount, method: p.method, reference: p.reference, paidAt: p.paidAt }));
        const paid = payments.reduce((sum, p) => sum + p.amount, 0);

        res.json({
            invoiceNumber: booking.invoiceNumber || `PRO-${booking.bookingReference}`,
            isProforma: !booking.invoiceNumber,
            bookingId: booking._id,
            bookingReference: booking.bookingReference,
            status: booking.status,
            guestName: booking.guestName,
            guestEmail: booking.guestEmail,
            guestPhone: booking.guestPhone,
            guestAddress: booking.guestId && booking.guestId.address ? booking.guestId.address : undefined,
            roomNumber: booking.roomNumber,
            roomType: booking.roomType,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            nights,
            items,
            subtotal,
            discounts,
            taxRate: booking.taxRate,
            tax: booking.taxAmount,
            total: booking.totalAmount,
            payments,
            amountPaid: Math.round(paid * 100) / 100,
            balanceDue: Math.round((booking.totalAmount - paid) * 100) / 100,
            paymentStatus: booking.paymentStatus,
            currency: booking.currency || 'USD',
            generatedAt: booking.invoiceGeneratedAt || new Date(),
        });
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.deleteBooking = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        if (booking.status === 'Checked In') {
            return res.status(400).json({ message: 'Check the guest out before deleting this booking.' });
        }
        await booking.deleteOne();

        if (booking.roomId) {
            const room = await Room.findById(booking.roomId);
            if (room && String(room.currentBooking) === String(booking._id)) {
                room.currentBooking = null;
                if (room.status === 'Reserved') room.status = 'Available';
                await saveUnlessShared(room);
            }
        }

        await logAudit(req, 'DELETE_BOOKING', booking._id);
        res.json({ message: 'Booking deleted' });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message });
    }
};
