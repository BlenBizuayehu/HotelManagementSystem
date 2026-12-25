const Room = require('../models/Room');
const Booking = require('../models/Booking');
const HousekeepingTask = require('../models/HousekeepingTask');
const AuditLog = require('../models/AuditLog');
const { parseStay, findAvailableRooms, priceStay, startOfUtcDay, DAY_MS } = require('../services/availability');

const logAudit = async (req, action, entityId, changes = {}) => {
    try {
        await AuditLog.create({
            userId: req.user?._id, username: req.user?.username, role: req.user?.role,
            action, entityType: 'Room', entityId, changes, status: 'Success', timestamp: new Date(),
        });
    } catch (err) {
        console.error('Audit log error:', err.message);
    }
};

// What anonymous website visitors may see about a room. No guests, bookings or
// housekeeping details.
const PUBLIC_FIELDS = '_id name roomNumber roomType description basePricePerNight capacity capacityType imageUrls amenities floor view bedType averageRating isMaintenanceBlocked status';
const toPublic = (room, extra = {}) => ({
    _id: room._id,
    name: room.name,
    roomNumber: room.roomNumber,
    roomType: room.roomType,
    description: room.description,
    basePricePerNight: room.basePricePerNight,
    capacity: room.capacity,
    capacityType: room.capacityType,
    imageUrls: room.imageUrls,
    amenities: room.amenities,
    floor: room.floor,
    view: room.view,
    bedType: room.bedType,
    averageRating: room.averageRating,
    isBookable: !room.isMaintenanceBlocked && !['Out of Order', 'Under Maintenance'].includes(room.status),
    ...extra,
});

// Fields staff can set when creating or editing a room.
const EDITABLE = ['name', 'roomNumber', 'roomType', 'description', 'basePricePerNight', 'capacity', 'capacityType', 'imageUrls', 'amenities', 'floor', 'view', 'bedType', 'smokingAllowed', 'petFriendly', 'weekendMultiplier', 'status', 'housekeepingStatus', 'isMaintenanceBlocked'];
const pickEditable = (body = {}) => {
    const data = {};
    for (const field of EDITABLE) if (body[field] !== undefined) data[field] = body[field];
    if (data.basePricePerNight === undefined && body.pricePerNight !== undefined) data.basePricePerNight = body.pricePerNight;
    if (typeof data.amenities === 'string') data.amenities = data.amenities.split(',').map(s => s.trim()).filter(Boolean);
    if (typeof data.imageUrls === 'string') data.imageUrls = data.imageUrls.split(/[\n,]/).map(s => s.trim()).filter(Boolean);
    if (Array.isArray(data.imageUrls)) data.imageUrls = data.imageUrls.filter(url => /^https:\/\//.test(url)).slice(0, 8);
    return data;
};

// Today's occupancy for each room, derived from the bookings the viewer can see. In the
// demo this makes the room board follow the visitor's own check-ins and check-outs.
const occupancyByRoom = async () => {
    const today = startOfUtcDay(new Date());
    const tomorrow = new Date(today + DAY_MS);
    const bookings = await Booking.find({
        itemType: 'Room',
        status: { $in: ['Checked In', 'Confirmed', 'Pending'] },
        checkIn: { $lt: tomorrow },
        checkOut: { $gte: new Date(today) },
    }).select('roomId status guestName checkIn checkOut bookingReference');

    const map = {};
    for (const b of bookings) {
        if (!b.roomId) continue;
        const key = String(b.roomId);
        const departing = startOfUtcDay(b.checkOut) <= today;
        if (b.status === 'Checked In') {
            map[key] = { state: departing ? 'Departing' : 'Occupied', guestName: b.guestName, bookingId: b._id, bookingReference: b.bookingReference, checkOut: b.checkOut };
        } else if (!map[key] && startOfUtcDay(b.checkIn) === today) {
            map[key] = { state: 'Arriving', guestName: b.guestName, bookingId: b._id, bookingReference: b.bookingReference, checkOut: b.checkOut };
        }
    }
    return map;
};

// Housekeeping state from a demo visitor's own tasks (sample rooms themselves are protected).
const TASK_TO_HOUSEKEEPING = { 'Pending': 'Needs Cleaning', 'In Progress': 'In Progress', 'Completed': 'Clean', 'Inspected': 'Inspected', 'Failed': 'Needs Cleaning' };
const sandboxHousekeepingByRoom = async (sandboxId) => {
    if (!sandboxId) return {};
    const tasks = await HousekeepingTask.find({ demoSessionId: sandboxId }).select('roomId status').sort({ _id: 1 });
    const map = {};
    for (const task of tasks) map[String(task.roomId)] = TASK_TO_HOUSEKEEPING[task.status];
    return map;
};

exports.getRooms = async (req, res) => {
    try {
        const { status, roomType, housekeepingStatus, floor } = req.query;
        const query = {};
        if (roomType) query.roomType = roomType;

        if (!req.user) {
            const rooms = await Room.find(query).select(PUBLIC_FIELDS).sort({ basePricePerNight: 1 });
            return res.json(rooms.map(room => toPublic(room)));
        }

        if (status) query.status = status;
        if (housekeepingStatus) query.housekeepingStatus = housekeepingStatus;
        if (floor) query.floor = parseInt(floor, 10);

        const [rooms, occupancy, sandboxHousekeeping] = await Promise.all([
            Room.find(query).populate('assignedHousekeeper', 'name').sort({ roomNumber: 1 }),
            occupancyByRoom(),
            sandboxHousekeepingByRoom(req.sandboxId),
        ]);
        res.json(rooms.map(room => {
            const data = room.toJSON();
            if (sandboxHousekeeping[String(room._id)]) data.housekeepingStatus = sandboxHousekeeping[String(room._id)];
            const occ = occupancy[String(room._id)];
            data.occupancy = occ || { state: room.isMaintenanceBlocked ? 'Blocked' : 'Vacant' };
            data.isBookable = !room.isMaintenanceBlocked && !['Out of Order', 'Under Maintenance'].includes(room.status);
            return data;
        }));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.getRoom = async (req, res) => {
    try {
        if (!req.user) {
            const room = await Room.findById(req.params.id).select(PUBLIC_FIELDS);
            if (!room) return res.status(404).json({ message: 'Room not found' });
            return res.json(toPublic(room));
        }
        const room = await Room.findById(req.params.id)
            .populate('assignedHousekeeper', 'name department')
            .populate('currentBooking', 'guestName checkIn checkOut status bookingReference');
        if (!room) return res.status(404).json({ message: 'Room not found' });
        res.json(room);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// GET /rooms/available?checkInDate=YYYY-MM-DD&checkOutDate=YYYY-MM-DD&guests=2
exports.getAvailableRooms = async (req, res) => {
    const { checkInDate, checkOutDate, roomType } = req.query;
    const guests = req.query.guests || req.query.capacity;
    if (!checkInDate || !checkOutDate) {
        return res.status(400).json({ message: 'Check-in and check-out dates are required.' });
    }
    const stay = parseStay(checkInDate, checkOutDate);
    if (stay.error) return res.status(400).json({ message: stay.error });

    try {
        const rooms = await findAvailableRooms(stay.checkIn, stay.checkOut, { capacity: guests, roomType });
        res.json(rooms.map(room => {
            const stayTotal = priceStay(room, stay.checkIn, stay.nights);
            return toPublic(room, {
                nights: stay.nights,
                stayTotal,
                currentPricePerNight: Math.round((stayTotal / stay.nights) * 100) / 100,
            });
        }));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.createRoom = async (req, res) => {
    try {
        const savedRoom = await new Room(pickEditable(req.body)).save();
        await logAudit(req, 'CREATE_ROOM', savedRoom._id);
        res.status(201).json(savedRoom);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.updateRoom = async (req, res) => {
    try {
        const room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ message: 'Room not found' });
        const changes = pickEditable(req.body);
        room.set(changes);
        const updatedRoom = await room.save();
        await logAudit(req, 'UPDATE_ROOM', updatedRoom._id, { fields: Object.keys(changes) });
        res.json(updatedRoom);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.updateRoomStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ message: 'Room not found' });
        const oldStatus = room.status;
        room.status = status;
        if (status === 'Available' && room.isMaintenanceBlocked && !room.maintenanceRequests.some(r => ['Open', 'In Progress'].includes(r.status))) {
            room.isMaintenanceBlocked = false;
        }
        await room.save();
        await logAudit(req, 'UPDATE_ROOM_STATUS', room._id, { before: { status: oldStatus }, after: { status } });
        res.json(room);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.updateHousekeepingStatus = async (req, res) => {
    try {
        const { housekeepingStatus, assignedHousekeeper } = req.body;
        const room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ message: 'Room not found' });
        room.housekeepingStatus = housekeepingStatus;
        if (housekeepingStatus === 'Clean' || housekeepingStatus === 'Inspected') {
            room.lastCleaned = new Date();
            if (room.status === 'Cleaning') room.status = 'Available';
        }
        if (assignedHousekeeper) room.assignedHousekeeper = assignedHousekeeper;
        await room.save();
        res.json(room);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.addMaintenanceRequest = async (req, res) => {
    try {
        const { issue, priority, notes } = req.body;
        if (!issue || !String(issue).trim()) return res.status(400).json({ message: 'Describe the issue.' });
        const room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ message: 'Room not found' });

        room.maintenanceRequests.push({
            issue: String(issue).slice(0, 300),
            priority: ['Low', 'Medium', 'High', 'Urgent'].includes(priority) ? priority : 'Medium',
            reportedBy: req.user._id,
            reportedAt: new Date(),
            notes: notes ? String(notes).slice(0, 500) : undefined,
            status: 'Open'
        });
        // High and urgent issues take the room out of sale until resolved.
        if (priority === 'High' || priority === 'Urgent') {
            room.isMaintenanceBlocked = true;
            room.status = 'Under Maintenance';
        }
        await room.save();
        res.status(201).json(room);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.updateMaintenanceRequest = async (req, res) => {
    try {
        const { status, notes } = req.body;
        const room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ message: 'Room not found' });

        const request = room.maintenanceRequests.id(req.params.requestId);
        if (!request) return res.status(404).json({ message: 'Maintenance request not found' });

        request.status = status;
        if (notes) request.notes = request.notes ? `${request.notes}\n${notes}` : notes;
        if (status === 'Resolved' || status === 'Closed') request.resolvedAt = new Date();

        const allResolved = room.maintenanceRequests.every(r => r.status === 'Resolved' || r.status === 'Closed');
        if (allResolved && (room.status === 'Under Maintenance' || room.isMaintenanceBlocked)) {
            room.isMaintenanceBlocked = false;
            room.status = 'Available';
            room.housekeepingStatus = 'Needs Cleaning';
        }
        await room.save();
        res.json(room);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.deleteRoom = async (req, res) => {
    try {
        const room = await Room.findById(req.params.id);
        if (!room) return res.status(404).json({ message: 'Room not found' });
        const activeBookings = await Booking.countDocuments({
            roomId: room._id,
            status: { $in: ['Confirmed', 'Checked In', 'Pending'] }
        });
        if (activeBookings > 0) {
            return res.status(400).json({ message: 'This room has upcoming or current bookings. Move or cancel them first.' });
        }
        await room.deleteOne();
        await logAudit(req, 'DELETE_ROOM', room._id);
        res.json({ message: 'Room deleted' });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message });
    }
};
