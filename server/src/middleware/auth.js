const jwt = require('jsonwebtoken');
const db = require('../db');

function sign(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// Token mandatory
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Login required' });
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  const user = await db.get('SELECT id, name, email, role, is_active FROM users WHERE id = ?', payload.id);
  if (!user) return res.status(401).json({ error: 'User not found' });
  if (!user.is_active) return res.status(403).json({ error: 'Account disabled by admin' });
  req.user = user;
  next();
}

// Token optional: sets req.user when valid, otherwise continues as a guest
async function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  // <audio>/<video> tags cannot send headers, so media URLs may carry ?token=
  const token = header.startsWith('Bearer ') ? header.slice(7) : (typeof req.query.token === 'string' ? req.query.token : null);
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await db.get('SELECT id, name, email, role, is_active FROM users WHERE id = ?', payload.id);
      if (user && user.is_active) req.user = user;
    } catch { /* guest */ }
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Not allowed' });
    }
    next();
  };
}

module.exports = { sign, requireAuth, optionalAuth, requireRole };
