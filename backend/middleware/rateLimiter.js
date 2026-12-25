const rateLimit = require('express-rate-limit');

// Limits are per client IP. server.js sets "trust proxy" so that behind Render's proxy each
// visitor is counted separately instead of everyone sharing the proxy's address.
const limiter = (windowMinutes, max, message, extra = {}) => rateLimit({
  windowMs: windowMinutes * 60 * 1000,
  max,
  message: { success: false, message },
  standardHeaders: true,
  legacyHeaders: false,
  ...extra,
});

// Sign-in attempts. Successful sign-ins are not counted.
const authLimiter = limiter(15, 10, 'Too many sign-in attempts. Please try again in 15 minutes.', { skipSuccessfulRequests: true });

// General API traffic. A dashboard load makes about a dozen requests.
const apiLimiter = limiter(15, 600, 'Too many requests from this address. Please slow down and try again shortly.');

// Public forms (bookings, testimonials, newsletter).
const publicWriteLimiter = limiter(15, 20, 'Too many submissions. Please try again in a few minutes.');

// AI assistant calls cost money; keep them modest.
const aiLimiter = limiter(10, 15, 'The AI assistant is busy. Please wait a few minutes before asking again.');

module.exports = {
  authLimiter,
  apiLimiter,
  publicWriteLimiter,
  aiLimiter,
};
