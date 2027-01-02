// PostgreSQL access. Queries use "?" placeholders, converted to $1, $2… here.
const { Pool, types } = require('pg');

// COUNT/SUM (int8) and ROUND/AVG (numeric) come back as strings by default
types.setTypeParser(20, Number);
types.setTypeParser(1700, Number);

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. Add your PostgreSQL connection string to server/.env');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL.replace('sslmode=require', 'sslmode=verify-full'),
  max: 5,
});
pool.on('error', (e) => console.error('Database connection error:', e.message));

const convert = (sql) => { let i = 0; return sql.replace(/\?/g, () => `$${++i}`); };

const bind = (client) => ({
  all: async (sql, ...args) => (await client.query(convert(sql), args)).rows,
  get: async (sql, ...args) => (await client.query(convert(sql), args)).rows[0],
  run: async (sql, ...args) => (await client.query(convert(sql), args)).rowCount,
});

// Run several statements as one transaction
async function tx(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(bind(client));
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// UTC timestamp as 'YYYY-MM-DD HH:MM:SS' text
const NOW = "to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'listener' CHECK (role IN ('contributor','listener','admin')),
  age_group TEXT,
  region TEXT,
  language TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('region','language','theme')),
  name TEXT NOT NULL,
  UNIQUE (type, name)
);

CREATE TABLE IF NOT EXISTS stories (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  media_path TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('audio','video')),
  region TEXT,
  language TEXT,
  theme TEXT,
  narrator_name TEXT,
  narrator_age_group TEXT,
  consent_given INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note TEXT,
  views INTEGER NOT NULL DEFAULT 0,
  plays INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS tags (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS story_tags (
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (story_id, tag_id)
);

CREATE TABLE IF NOT EXISTS ratings (
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  PRIMARY KEY (story_id, user_id)
);

-- Video section: length of the recording, and where a video comes from / who to credit
ALTER TABLE stories ADD COLUMN IF NOT EXISTS duration_seconds INTEGER;
ALTER TABLE stories ADD COLUMN IF NOT EXISTS source_type TEXT;
ALTER TABLE stories ADD COLUMN IF NOT EXISTS credit TEXT;
ALTER TABLE stories ADD COLUMN IF NOT EXISTS source_url TEXT;

CREATE INDEX IF NOT EXISTS idx_stories_status ON stories(status);
CREATE INDEX IF NOT EXISTS idx_stories_user ON stories(user_id);
`;

module.exports = {
  ...bind(pool),
  tx,
  NOW,
  init: () => pool.query(SCHEMA),
  close: () => pool.end(),
};
