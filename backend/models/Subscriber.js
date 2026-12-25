// Fix: Provide full content for Subscriber.js
const mongoose = require('mongoose');

const SubscriberSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        match: [/.+\@.+\..+/, 'Please fill a valid email address']
    },
    createdAt: { type: Date, default: Date.now }
});

SubscriberSchema.index({ email: 1, demoSessionId: 1 }, { unique: true });

SubscriberSchema.plugin(require('../utils/demoSandbox').demoSandboxPlugin);

module.exports = mongoose.model('Subscriber', SubscriberSchema);
