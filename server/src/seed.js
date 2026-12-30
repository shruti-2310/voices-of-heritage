require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

async function main() {
  await db.init();

  // Admin user
  const email = (process.env.ADMIN_EMAIL || 'admin@heritage.local').toLowerCase();
  if (!(await db.get('SELECT 1 FROM users WHERE email = ?', email))) {
    if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) {
      throw new Error('Set ADMIN_PASSWORD (at least 8 characters) in server/.env before running the seed.');
    }
    await db.run("INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?, 'admin')",
      'Archive Admin', email, bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10));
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
  for (const [type, names] of Object.entries(defaults)) {
    for (const name of names) await db.run('INSERT INTO categories (type, name) VALUES (?, ?) ON CONFLICT DO NOTHING', type, name);
  }
  console.log('Categories seeded');
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => db.close());
