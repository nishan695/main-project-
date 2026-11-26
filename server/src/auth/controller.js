const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');

// Helpers
function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

// Validation
function validateRegisterInput({ email, password }) {
  const errors = [];
  if (!email || typeof email !== 'string') errors.push('Invalid email');
  else {
    const normalized = normalizeEmail(email);
    const emailRegex = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    if (!emailRegex.test(normalized)) errors.push('Invalid email format');
  }
  if (!password || typeof password !== 'string') errors.push('Invalid password');
  else if (password.length < 8) errors.push('Password must be at least 8 characters');
  return errors;
}

// PUBLIC: Student registration
async function register(req, res) {
  const { email, password, firstName, lastName } = req.body || {};
  const errors = validateRegisterInput({ email, password });
  if (errors.length) {
    return res.status(400).json({ status: 'error', message: errors.join(', ') });
  }
  const normalizedEmail = normalizeEmail(email);
  try {
    const passwordHash = await bcrypt.hash(password, 10); // salt rounds 10
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        firstName: firstName?.trim() || null,
        lastName: lastName?.trim() || null,
        role: 'STUDENT',
      },
      select: { id: true, email: true, role: true, firstName: true, lastName: true },
    });
    return res.status(201).json({ status: 'ok', user });
  } catch (err) {
    // Prisma unique constraint violation
    if (err.code === 'P2002') {
      return res.status(400).json({ status: 'error', message: 'Email already in use' });
    }
    console.error('Register error');
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// PUBLIC: Login
async function login(req, res) {
  const { email, password } = req.body || {};
  const normalizedEmail = email ? normalizeEmail(email) : null;
  if (!normalizedEmail || !password) {
    // generic error to avoid revealing existence
    return res.status(401).json({ status: 'error', message: 'Invalid credentials' });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, passwordHash: true, role: true },
    });
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Invalid credentials' });
    }
    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      return res.status(401).json({ status: 'error', message: 'Invalid credentials' });
    }
    const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
    return res.json({ status: 'ok', token });
  } catch (err) {
    console.error('Login error');
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// PROTECTED: Get current user profile
async function me(req, res) {
  // verifyToken middleware ensures req.user
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, email: true, role: true, firstName: true, lastName: true },
  });
  return res.json({ status: 'ok', user });
}

// PROTECTED: Stateless logout
function logout(req, res) {
  // client just discards token
  return res.json({ status: 'ok', message: 'Logged out' });
}

// ADMIN ONLY: Create user with specific role (INSTRUCTOR or ADMIN)
async function adminCreateUser(req, res) {
  // verifyToken + requireRole('ADMIN') applied in route
  const { email, password, role, firstName, lastName } = req.body || {};
  const allowedRoles = ['INSTRUCTOR', 'ADMIN'];
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({ status: 'error', message: 'Invalid role for admin creation' });
  }
  const errors = validateRegisterInput({ email, password });
  if (errors.length) {
    return res.status(400).json({ status: 'error', message: errors.join(', ') });
  }
  const normalizedEmail = normalizeEmail(email);
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        role,
        firstName: firstName?.trim() || null,
        lastName: lastName?.trim() || null,
      },
      select: { id: true, email: true, role: true, firstName: true, lastName: true },
    });
    return res.status(201).json({ status: 'ok', user });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(400).json({ status: 'error', message: 'Email already in use' });
    }
    console.error('Admin create user error');
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

module.exports = { register, login, me, logout, adminCreateUser };
