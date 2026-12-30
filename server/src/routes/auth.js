const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { sign, requireAuth } = require('../middleware/auth');

const router = express.Router();

const PUBLIC_FIELDS = 'id, name, email, role, age_group, region, language, created_at';

// Admin cannot be self-registered
const SELF_ROLES = ['contributor', 'listener'];

router.post('/register', async (req, res) => {
  const { name, email, password, role = 'listener', age_group, region, language } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email' });
  if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (!SELF_ROLES.includes(role)) return res.status(400).json({ error: 'Role must be contributor or listener' });

  const mail = String(email).trim().toLowerCase();
  if (await db.get('SELECT 1 FROM users WHERE email = ?', mail)) {
    return res.status(409).json({ error: 'This email is already registered' });
  }

  const hash = bcrypt.hashSync(String(password), 10);
  const user = await db.get(
    `INSERT INTO users (name, email, password_hash, role, age_group, region, language) VALUES (?,?,?,?,?,?,?)
     RETURNING ${PUBLIC_FIELDS}`,
    String(name).trim(), mail, hash, role, age_group || null, region || null, language || null);
  res.status(201).json({ token: sign(user), user });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const row = await db.get('SELECT * FROM users WHERE email = ?', String(email).trim().toLowerCase());
  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  if (!row.is_active) return res.status(403).json({ error: 'Account disabled by admin' });

  const user = await db.get(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, row.id);
  res.json({ token: sign(user), user });
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await db.get(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, req.user.id) });
});

module.exports = router;
