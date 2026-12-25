
const HousekeepingTask = require('../models/HousekeepingTask');
const Room = require('../models/Room');
const Employee = require('../models/Employee');
const AuditLog = require('../models/AuditLog');
const { saveUnlessShared } = require('../utils/demoSandbox');

const TASK_TYPES = ['Checkout Clean', 'Stayover Clean', 'Deep Clean', 'Inspection', 'Maintenance Clean'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const NEXT_STATUS = {
    'Pending': ['In Progress', 'Completed'],
    'In Progress': ['Completed', 'Pending'],
    'Completed': [],
    'Inspected': [],
    'Failed': ['In Progress', 'Completed'],
};

// Room side effects use saveUnlessShared: in the demo, protected sample rooms keep their
// stored status and the room board follows the visitor's own tasks instead.
const updateRoom = async (roomId, changes) => {
    if (!roomId) return;
    const room = await Room.findById(roomId);
    if (!room) return;
    Object.assign(room, changes);
    await saveUnlessShared(room);
};

const logAudit = async (userId, username, role, action, entityType, entityId, changes = {}, status = 'Success') => {
    try {
        await AuditLog.create({ userId, username, role, action, entityType, entityId, changes, status, timestamp: new Date() });
    } catch (err) {
        console.error('Audit log error:', err);
    }
};

exports.getTasks = async (req, res) => {
    try {
        const { status, assignedTo, roomId, priority } = req.query;
        const query = {};
        
        if (status) query.status = status;
        if (assignedTo) query.assignedTo = assignedTo;
        if (roomId) query.roomId = roomId;
        if (priority) query.priority = priority;
        
        const tasks = await HousekeepingTask.find(query)
            .populate('roomId', 'name roomNumber roomType status')
            .populate('assignedTo', 'name department')
            .populate('assignedBy', 'username')
            .sort({ scheduledFor: 1, priority: -1 });
        res.json(tasks);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.getTask = async (req, res) => {
    try {
        const task = await HousekeepingTask.findById(req.params.id)
            .populate('roomId')
            .populate('assignedTo')
            .populate('assignedBy')
            .populate('inspectedBy');
        if (!task) return res.status(404).json({ message: 'Task not found' });
        res.json(task);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.createTask = async (req, res) => {
    try {
        const { roomId, taskType, priority, assignedTo, notes, scheduledFor } = req.body;
        const room = roomId && await Room.findById(roomId);
        if (!room) return res.status(400).json({ message: 'Choose a room.' });
        if (!TASK_TYPES.includes(taskType)) return res.status(400).json({ message: 'Choose a task type.' });

        const task = await HousekeepingTask.create({
            roomId: room._id,
            roomNumber: room.roomNumber,
            taskType,
            priority: PRIORITIES.includes(priority) ? priority : 'Medium',
            assignedTo: assignedTo || undefined,
            assignedBy: req.user._id,
            notes: notes ? String(notes).slice(0, 500) : undefined,
            scheduledFor: scheduledFor ? new Date(scheduledFor) : new Date(),
        });
        await updateRoom(room._id, { housekeepingStatus: 'Needs Cleaning' });
        
        await logAudit(req.user._id, req.user.username, req.user.role, 'CREATE_HOUSEKEEPING_TASK', 'HousekeepingTask', task._id, {}, 'Success');
        res.status(201).json(task);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.assignTask = async (req, res) => {
    try {
        const { assignedTo } = req.body;
        const task = await HousekeepingTask.findById(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });
        
        const employee = await Employee.findById(assignedTo);
        if (!employee) return res.status(404).json({ message: 'Employee not found' });
        
        task.assignedTo = assignedTo;
        task.status = 'Pending';
        await task.save();
        
        await logAudit(req.user._id, req.user.username, req.user.role, 'ASSIGN_HOUSEKEEPING_TASK', 'HousekeepingTask', task._id, { assignedTo }, 'Success');
        res.json(task);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.updateTaskStatus = async (req, res) => {
    try {
        const { status, checklist, notes } = req.body;
        const task = await HousekeepingTask.findById(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });
        
        const oldStatus = task.status;
        if (status !== oldStatus && !(NEXT_STATUS[oldStatus] || []).includes(status)) {
            return res.status(400).json({ message: `A ${oldStatus.toLowerCase()} task cannot move to ${String(status).toLowerCase()}.` });
        }
        task.status = status;
        
        if (status === 'In Progress' && !task.startedAt) {
            task.startedAt = new Date();
        }
        
        if (status === 'Completed') {
            task.completedAt = new Date();
            if (task.startedAt) {
                task.actualDuration = Math.round((task.completedAt - task.startedAt) / (1000 * 60));
            }
            
            const room = task.roomId && await Room.findById(task.roomId);
            await updateRoom(task.roomId, {
                housekeepingStatus: 'Clean',
                lastCleaned: new Date(),
                ...(room && room.status === 'Cleaning' ? { status: 'Available' } : {}),
            });
        }
        if (status === 'In Progress') await updateRoom(task.roomId, { housekeepingStatus: 'In Progress' });
        
        if (checklist) task.checklist = checklist;
        if (notes) task.notes = String(notes).slice(0, 500);
        
        await task.save();
        
        await logAudit(req.user._id, req.user.username, req.user.role, 'UPDATE_HOUSEKEEPING_TASK', 'HousekeepingTask', task._id, {
            before: { status: oldStatus },
            after: { status: task.status }
        }, 'Success');
        
        res.json(task);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.inspectTask = async (req, res) => {
    try {
        const { passed, notes } = req.body;
        const task = await HousekeepingTask.findById(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });
        
        if (task.status !== 'Completed') {
            return res.status(400).json({ message: 'Task must be completed before inspection' });
        }
        
        task.status = passed ? 'Inspected' : 'Failed';
        task.inspectedAt = new Date();
        task.inspectedBy = req.user._id;
        if (notes) task.notes = (task.notes || '') + '\nInspection: ' + notes;
        
        await updateRoom(task.roomId, { housekeepingStatus: passed ? 'Inspected' : 'Needs Cleaning' });
        
        await task.save();
        res.json(task);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
};

exports.deleteTask = async (req, res) => {
    try {
        const task = await HousekeepingTask.findById(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });
        await task.deleteOne();
        
        await logAudit(req.user._id, req.user.username, req.user.role, 'DELETE_HOUSEKEEPING_TASK', 'HousekeepingTask', task._id, {}, 'Success');
        res.json({ message: 'Task deleted' });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message });
    }
};
