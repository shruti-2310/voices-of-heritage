require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

// Admin user
const email = (process.env.ADMIN_EMAIL || 'admin@heritage.local').toLowerCase();
if (!db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) {
    console.error('Set ADMIN_PASSWORD (at least 8 characters) in server/.env before running the seed.');
    process.exit(1);
  }
  db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?, 'admin')")
    .run('Archive Admin', email, bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10));
  console.log('Admin created:', email);
} else {
  console.log('Admin already exists:', email);
}

// Default categories
const defaults = {
  region: ['North India', 'South India', 'East India', 'West India', 'Central India', 'North-East India'],
  language: ['Hindi', 'English', 'Marathi', 'Gujarati', 'Bengali', 'Tamil', 'Telugu', 'Punjabi', 'Rajasthani', 'Bhojpuri'],
  theme: ['Folk Tales', 'Festivals & Rituals', 'Childhood Memories', 'Freedom Struggle', 'Traditional Crafts', 'Food & Recipes', 'Songs & Lullabies', 'Village Life'],
};
const ins = db.prepare('INSERT OR IGNORE INTO categories (type, name) VALUES (?, ?)');
for (const [type, names] of Object.entries(defaults)) names.forEach((n) => ins.run(type, n));
console.log('Categories seeded');
