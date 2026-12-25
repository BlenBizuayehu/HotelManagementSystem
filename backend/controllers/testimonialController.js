// Fix: Provide full content for testimonialController.js
const Testimonial = require('../models/Testimonial');

exports.getTestimonials = async (req, res) => {
    try {
        const testimonials = await Testimonial.find().sort({ _id: -1 });
        res.json(testimonials);
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message });
    }
};

exports.createTestimonial = async (req, res) => {
    try {
        // Only these fields are accepted from the public form.
        const name = String(req.body.name || '').trim();
        const location = String(req.body.location || '').trim();
        const comment = String(req.body.comment || '').trim();
        const rating = Number(req.body.rating);
        if (name.length < 2 || name.length > 60) return res.status(400).json({ message: 'Please enter your name (2 to 60 characters).' });
        if (location.length < 2 || location.length > 60) return res.status(400).json({ message: 'Please enter where you are from (2 to 60 characters).' });
        if (comment.length < 10 || comment.length > 600) return res.status(400).json({ message: 'Please write between 10 and 600 characters.' });
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Please choose a rating from 1 to 5.' });

        const newTestimonial = new Testimonial({
            name, location, comment, rating,
            avatarUrl: `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(name)}`,
        });
        const savedTestimonial = await newTestimonial.save();
        res.status(201).json(savedTestimonial);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};

exports.deleteTestimonial = async (req, res) => {
    try {
        const testimonial = await Testimonial.findById(req.params.id);
        if (!testimonial) return res.status(404).json({ message: 'Testimonial not found' });
        await testimonial.deleteOne();
        res.json({ message: 'Testimonial deleted' });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message });
    }
};