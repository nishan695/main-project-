const express = require('express');
const rateLimit = require('express-rate-limit');
const { register, login, me, logout, adminCreateUser } = require('./controller');
const { verifyToken, requireRole } = require('./middleware');

const router = express.Router();

// Stricter limiter for auth routes (e.g., 10 requests per 5 minutes per IP)
const authLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

// Public routes
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);

// Protected routes – require a valid JWT
router.get('/me', verifyToken, me);
router.post('/logout', verifyToken, logout);
router.post('/users', verifyToken, requireRole('ADMIN'), adminCreateUser);

module.exports = router;
