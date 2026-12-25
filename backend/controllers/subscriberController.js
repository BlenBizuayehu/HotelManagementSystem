// Fix: Provide full content for subscriberController.js
const Subscriber = require('../models/Subscriber');

exports.subscribe = async (req, res) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) {
            return res.status(400).json({ message: 'Please enter a valid email address.' });
        }
        const existingSubscriber = await Subscriber.findOne({ email });
        if (existingSubscriber) {
            return res.status(200).json({ message: 'You are already on the list. Thank you!' });
        }
        const newSubscriber = new Subscriber({ email });
        await newSubscriber.save();
        res.status(201).json({ message: 'Successfully subscribed!' });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message });
    }
};
