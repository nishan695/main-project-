const jwt = require('jsonwebtoken');
const prisma = require('../prisma');

// Verify JWT and fetch user from DB
async function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ status: 'error', message: 'Unauthorized' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // Fetch latest user (ensures role and account status are current)
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true }
    });
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Unauthorized' });
    }
    // If we had an "active" flag we could check here; schema currently has none.
    req.user = user;
    next();
  } catch (err) {
    console.error('Auth token error'); // do not log token details
    return res.status(401).json({ status: 'error', message: 'Unauthorized' });
  }
}

function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'Unauthorized' });
    }
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({ status: 'error', message: 'Forbidden' });
    }
    next();
  };
}

module.exports = { verifyToken, requireRole };
