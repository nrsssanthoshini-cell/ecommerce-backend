// middleware/rateLimiter.js
// Prevents brute-force and DDoS attacks

const rateLimit = require('express-rate-limit');

const rateLimiter = rateLimit({
  windowMs:         15 * 60 * 1000, // 15 minutes
  max:              100,             // Max 100 requests per window per IP
  standardHeaders:  true,           // Return rate limit info in headers
  legacyHeaders:    false,
  message: {
    message: 'Too many requests — please try again after 15 minutes',
  },
});

// Stricter limiter for auth routes (prevent brute force on login)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      10,
  message: {
    message: 'Too many login attempts — please try again after 15 minutes',
  },
});

module.exports = rateLimiter;
module.exports.authLimiter = authLimiter;
