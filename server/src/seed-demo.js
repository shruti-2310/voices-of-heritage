// Demo data for local testing ONLY. Not real oral histories.
//   npm run seed:demo           -> add demo users + stories
//   npm run seed:demo -- --clear -> remove everything this script added
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');

const UPLOADS = path.join(__dirname, '..', 'uploads');
const DOMAIN = '@demo.local';

function clear() {
  const files = db.prepare(
    `SELECT s.media_path FROM stories s JOIN users u ON u.id = s.user_id WHERE u.email LIKE ?`).all(`%${DOMAIN}`);
  files.forEach((f) => fs.rmSync(path.join(UPLOADS, f.media_path), { force: true }));
  const info = db.prepare('DELETE FROM users WHERE email LIKE ?').run(`%${DOMAIN}`);
  db.exec('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM story_tags)');
  console.log(`Removed ${info.changes} demo users and their stories`);
}

// Short sine-wave WAV so the player has something real to play
function makeWav(file, freq, seconds = 4) {
  const rate = 8000;
  const n = rate * seconds;
  const buf = Buffer.alloc(44 + n);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34);
  buf.write('data', 36); buf.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) buf[44 + i] = 128 + Math.round(40 * Math.sin((2 * Math.PI * freq * i) / rate));
  fs.writeFileSync(path.join(UPLOADS, file), buf);
}

if (process.argv.includes('--clear')) { clear(); process.exit(0); }
clear(); // idempotent

const hash = bcrypt.hashSync('Demo@123', 10);
const addUser = (name, email, role, region, language) =>
  Number(db.prepare('INSERT INTO users (name,email,password_hash,role,region,language) VALUES (?,?,?,?,?,?)')
    .run(name, email + DOMAIN, hash, role, region, language).lastInsertRowid);

const asha = addUser('Asha Verma (demo)', 'asha', 'contributor', 'North India', 'Hindi');
const ravi = addUser('Ravi Nair (demo)', 'ravi', 'contributor', 'South India', 'Tamil');
addUser('Leena Shah (demo)', 'listener', 'listener', null, null);

const stories = [
  [asha, 'Dadi ki Diwali ki yaadein', 'My grandmother describes how the whole village lit clay lamps together.', 'North India', 'Hindi', 'Festivals & Rituals', 'Savitri Devi', '60+', 'approved', 'diwali,village,family', 440, 'audio'],
  [asha, 'The folk tale of the clever crow', 'A traditional story told to children at bedtime.', 'North India', 'Hindi', 'Folk Tales', 'Mohan Lal', '60+', 'approved', 'folk,children', 523, 'audio'],
  [asha, 'Lullabies from Rajasthan', 'Songs sung to put babies to sleep.', 'West India', 'Rajasthani', 'Songs & Lullabies', 'Geeta Bai', '46–60', 'approved', 'songs,lullaby', 392, 'audio'],
  [ravi, 'Pongal morning in my village', 'How the harvest festival was celebrated fifty years ago.', 'South India', 'Tamil', 'Festivals & Rituals', 'Kannamma', '60+', 'approved', 'pongal,harvest', 349, 'audio'],
  [ravi, 'Making palm-leaf baskets', 'A craftsman explains the old technique step by step.', 'South India', 'Tamil', 'Traditional Crafts', 'Murugan', '60+', 'approved', 'craft,palm', 494, 'audio'],
  [ravi, 'Memories of the 1947 journey', 'An elder recalls travelling during the Partition.', 'North India', 'English', 'Freedom Struggle', 'Harbans Singh', '60+', 'approved', 'history,1947', 587, 'audio'],
  [asha, 'Grandfather and the river (waiting for review)', 'Sample pending story.', 'East India', 'Bengali', 'Village Life', 'Nitai Das', '60+', 'pending', 'river', 466, 'audio'],
  [ravi, 'Recipe for traditional sambar (rejected sample)', 'Sample rejected story.', 'South India', 'Tamil', 'Food & Recipes', 'Lakshmi', '46–60', 'rejected', 'food', 415, 'audio'],
];

const insStory = db.prepare(
  `INSERT INTO stories (user_id,title,description,media_path,media_type,region,language,theme,narrator_name,narrator_age_group,
   consent_given,status,admin_note,views,plays,reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?)`);
stories.forEach((s, i) => {
  const [uid, title, desc, region, lang, theme, narrator, age, status, tags, freq, type] = s;
  const file = `demo-${i + 1}.wav`;
  makeWav(file, freq);
  const id = Number(insStory.run(uid, title, desc, file, type, region, lang, theme, narrator, age, status,
    status === 'rejected' ? 'Audio is too noisy. Please re-record in a quieter room.' : null,
    status === 'approved' ? 20 + i * 7 : 0, status === 'approved' ? 8 + i * 3 : 0,
    status === 'pending' ? null : new Date().toISOString().slice(0, 19).replace('T', ' ')).lastInsertRowid);
  tags.split(',').forEach((t) => {
    db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').run(t);
    db.prepare('INSERT INTO story_tags (story_id, tag_id) VALUES (?, (SELECT id FROM tags WHERE name = ?))').run(id, t);
  });
});
// A few ratings so the satisfaction KPI has something to show
const listenerId = db.prepare('SELECT id FROM users WHERE email = ?').get('listener' + DOMAIN).id;
const rate = db.prepare('INSERT OR REPLACE INTO ratings (story_id, user_id, stars) VALUES (?,?,?)');
db.prepare("SELECT id, user_id FROM stories WHERE status='approved' ORDER BY id").all().forEach((s, i) => {
  rate.run(s.id, listenerId, [5, 4, 5, 3, 4, 5][i % 6]);
  const other = s.user_id === asha ? ravi : asha; // contributors can rate each other's stories
  rate.run(s.id, other, [4, 5, 4, 4, 5, 3][i % 6]);
});
console.log('Demo data added. Logins (password Demo@123): asha@demo.local, ravi@demo.local, listener@demo.local');
