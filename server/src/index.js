const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const prisma = require('./prisma'); // shared Prisma instance
const authRouter = require('./auth/routes');
const adminRouter = require('./admin/routes'); // NEW admin router
const instructorRouter = require('./instructor/routes');
const studentRouter = require('./student/routes');

const app = express();
app.use(cors());
app.use(helmet());
app.use(express.json());
// General API limiter (100 requests per minute)
app.use(rateLimit({ windowMs: 60 * 1000, max: 100 }));

// Health check – verifies DB connectivity via Prisma
app.get('/api/health', async (req, res) => {
  try {
    await prisma.user.findFirst({ select: { id: true } });
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health check DB error:', err);
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

// Authentication routes
app.use('/api/auth', authRouter);

// ADMIN routes
app.use('/api/admin', adminRouter); // <-- added

// INSTRUCTOR & STUDENT routes
app.use('/api/instructor', instructorRouter);
app.use('/api/student', studentRouter);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

