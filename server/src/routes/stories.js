const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const db = require('../db');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const storageLayer = require('../storage');
const UPLOAD_DIR = storageLayer.UPLOAD_DIR;
const MAX_MB = 200;

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.webm';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^(audio|video)\//.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only audio or video files are allowed'));
  },
});

function clean(v, max = 500) {
  const s = (v ?? '').toString().trim();
  return s ? s.slice(0, max) : null;
}

const BASE_SELECT = `
  SELECT s.*, u.name AS contributor_name,
    (SELECT group_concat(t.name, ',') FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id) AS tags,
    (SELECT ROUND(AVG(stars), 1) FROM ratings r WHERE r.story_id = s.id) AS avg_rating,
    (SELECT COUNT(*) FROM ratings r WHERE r.story_id = s.id) AS rating_count
  FROM stories s JOIN users u ON u.id = s.user_id`;

// Shape a DB row for the API. Admin notes/ownership info only for owner or admin.
function shape(row, viewer) {
  if (!row) return null;
  const { tags, ...rest } = row;
  const privileged = viewer && (viewer.role === 'admin' || viewer.id === row.user_id);
  if (!privileged) { delete rest.admin_note; delete rest.user_id; }
  delete rest.media_path;
  return { ...rest, media_url: storageLayer.mediaUrl(row.media_path), tags: tags ? tags.split(',') : [] };
}

function saveTags(storyId, raw) {
  db.prepare('DELETE FROM story_tags WHERE story_id = ?').run(storyId);
  const tags = [...new Set(String(raw || '').split(',').map((t) => t.trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 10);
  for (const t of tags) {
    db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').run(t);
    const tag = db.prepare('SELECT id FROM tags WHERE name = ?').get(t);
    db.prepare('INSERT OR IGNORE INTO story_tags (story_id, tag_id) VALUES (?,?)').run(storyId, tag.id);
  }
}

// Public: archive numbers for the home page
router.get('/public-stats', (req, res) => {
  const one = (sql) => db.prepare(sql).get().n;
  res.json({
    stories: one("SELECT COUNT(*) n FROM stories WHERE status='approved'"),
    contributors: one("SELECT COUNT(DISTINCT user_id) n FROM stories WHERE status='approved'"),
    languages: one("SELECT COUNT(DISTINCT language) n FROM stories WHERE status='approved' AND language IS NOT NULL"),
    plays: one("SELECT COALESCE(SUM(plays),0) n FROM stories WHERE status='approved'"),
  });
});

// Public: search & filter approved stories
router.get('/stories', (req, res) => {
  const { q, region, language, theme, type, tag, sort = 'newest' } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(48, Math.max(1, parseInt(req.query.limit) || 12));

  const where = ["s.status = 'approved'"];
  const args = [];
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push(`(s.title LIKE ? OR s.description LIKE ? OR s.narrator_name LIKE ? OR s.region LIKE ?
      OR EXISTS (SELECT 1 FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id AND t.name LIKE ?))`);
    args.push(like, like, like, like, like);
  }
  if (region) { where.push('s.region = ?'); args.push(region); }
  if (language) { where.push('s.language = ?'); args.push(language); }
  if (theme) { where.push('s.theme = ?'); args.push(theme); }
  if (['audio', 'video'].includes(type)) { where.push('s.media_type = ?'); args.push(type); }
  if (tag) {
    where.push('EXISTS (SELECT 1 FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id AND t.name = ?)');
    args.push(String(tag).toLowerCase());
  }

  const order = { newest: 's.created_at DESC, s.id DESC', oldest: 's.created_at ASC, s.id ASC', popular: '(s.plays + s.views) DESC, s.id DESC',
    rating: '(SELECT COALESCE(AVG(stars), 0) FROM ratings r WHERE r.story_id = s.id) DESC, s.id DESC' }[sort] || 's.created_at DESC';
  const clause = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) n FROM stories s WHERE ${clause}`).get(...args).n;
  const rows = db.prepare(`${BASE_SELECT} WHERE ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args, limit, (page - 1) * limit);

  res.json({ stories: rows.map((r) => shape(r, null)), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// Contributor: own stories (any status)
router.get('/stories/mine', requireAuth, requireRole('contributor'), (req, res) => {
  const rows = db.prepare(`${BASE_SELECT} WHERE s.user_id = ? ORDER BY s.created_at DESC, s.id DESC`).all(req.user.id);
  res.json({ stories: rows.map((r) => shape(r, req.user)) });
});

// One story. Approved = public. Pending/rejected = owner or admin only.
router.get('/stories/:id', optionalAuth, (req, res) => {
  const row = db.prepare(`${BASE_SELECT} WHERE s.id = ?`).get(req.params.id);
  const allowed = row && (row.status === 'approved' || (req.user && (req.user.role === 'admin' || req.user.id === row.user_id)));
  if (!allowed) return res.status(404).json({ error: 'Story not found' });
  const story = shape(row, req.user);
  story.my_rating = req.user
    ? db.prepare('SELECT stars FROM ratings WHERE story_id = ? AND user_id = ?').get(row.id, req.user.id)?.stars ?? null
    : null;
  res.json({ story });
});

// Any logged-in user can rate a published story 1-5 (not their own). Rating again updates it.
router.post('/stories/:id/rate', requireAuth, (req, res) => {
  const stars = Number(req.body?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: 'Rating must be 1 to 5 stars' });
  const row = db.prepare("SELECT id, user_id FROM stories WHERE id = ? AND status = 'approved'").get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Story not found' });
  if (row.user_id === req.user.id) return res.status(403).json({ error: 'You cannot rate your own story' });

  db.prepare(
    `INSERT INTO ratings (story_id, user_id, stars) VALUES (?,?,?)
     ON CONFLICT(story_id, user_id) DO UPDATE SET stars = excluded.stars, created_at = CURRENT_TIMESTAMP`
  ).run(row.id, req.user.id, stars);
  const agg = db.prepare('SELECT ROUND(AVG(stars),1) AS avg_rating, COUNT(*) AS rating_count FROM ratings WHERE story_id = ?').get(row.id);
  res.json({ ...agg, my_rating: stars });
});

// Media files: approved = public; pending/rejected = owner or admin only.
// Looked up by exact stored filename, so no path tricks are possible.
router.get('/media/:file', optionalAuth, (req, res) => {
  const row = db.prepare('SELECT user_id, status FROM stories WHERE media_path = ?').get(req.params.file);
  const allowed = row && (row.status === 'approved' || (req.user && (req.user.role === 'admin' || req.user.id === row.user_id)));
  if (!allowed) return res.status(404).json({ error: 'File not found' });
  storageLayer.send(res, req.params.file);
});

// Engagement counters (approved stories only)
router.post('/stories/:id/view', (req, res) => {
  db.prepare("UPDATE stories SET views = views + 1 WHERE id = ? AND status = 'approved'").run(req.params.id);
  res.json({ ok: true });
});
router.post('/stories/:id/play', (req, res) => {
  db.prepare("UPDATE stories SET plays = plays + 1 WHERE id = ? AND status = 'approved'").run(req.params.id);
  res.json({ ok: true });
});

// Owner edits details. Any edit sends the story back for review.
router.put('/stories/:id', requireAuth, requireRole('contributor'), (req, res) => {
  const row = db.prepare('SELECT * FROM stories WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'Story not found' });
  const b = req.body || {};
  const title = clean(b.title, 150);
  if (!title) return res.status(400).json({ error: 'Story title is required' });

  try {
    db.exec('BEGIN');
    db.prepare(
      `UPDATE stories SET title=?, description=?, region=?, language=?, theme=?, narrator_name=?, narrator_age_group=?,
       status='pending', admin_note=NULL, reviewed_at=NULL WHERE id=?`
    ).run(title, clean(b.description, 3000), clean(b.region, 100), clean(b.language, 100), clean(b.theme, 100),
      clean(b.narrator_name, 100), clean(b.narrator_age_group, 50), row.id);
    saveTags(row.id, b.tags);
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch {}
    console.error(e);
    return res.status(500).json({ error: 'Could not update the story' });
  }
  res.json({ story: shape(db.prepare(`${BASE_SELECT} WHERE s.id = ?`).get(row.id), req.user) });
});

// Owner (or admin) deletes a story and its media file
router.delete('/stories/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM stories WHERE id = ?').get(req.params.id);
  if (!row || (req.user.role !== 'admin' && row.user_id !== req.user.id)) {
    return res.status(404).json({ error: 'Story not found' });
  }
  db.prepare('DELETE FROM stories WHERE id = ?').run(row.id);
  storageLayer.remove(row.media_path);
  res.json({ ok: true });
});

// Public: dropdown options (regions, languages, themes)
router.get('/categories', (req, res) => {
  const rows = db.prepare('SELECT id, type, name FROM categories ORDER BY name').all();
  const out = { region: [], language: [], theme: [] };
  rows.forEach((r) => out[r.type].push({ id: r.id, name: r.name }));
  res.json(out);
});

// Contributor: submit a story for review
router.post('/stories', requireAuth, requireRole('contributor'), upload.single('media'), (req, res) => {
  const file = req.file;
  const fail = (code, msg) => {
    if (file) fs.unlink(file.path, () => {});
    return res.status(code).json({ error: msg });
  };

  if (!file) return res.status(400).json({ error: 'Please record or choose an audio/video file' });

  const b = req.body;
  const title = clean(b.title, 150);
  if (!title) return fail(400, 'Story title is required');
  if (!['1', 'true', 'on'].includes(String(b.consent))) {
    return fail(400, 'Narrator consent is required before submitting');
  }

  const media_type = file.mimetype.startsWith('video/') && b.media_type !== 'audio' ? 'video' : 'audio';

  const tx = { id: null };
  try {
    db.exec('BEGIN');
    const info = db
      .prepare(
        `INSERT INTO stories
         (user_id, title, description, media_path, media_type, region, language, theme,
          narrator_name, narrator_age_group, consent_given)
         VALUES (?,?,?,?,?,?,?,?,?,?,1)`
      )
      .run(
        req.user.id, title, clean(b.description, 3000), file.filename, media_type,
        clean(b.region, 100), clean(b.language, 100), clean(b.theme, 100),
        clean(b.narrator_name, 100), clean(b.narrator_age_group, 50)
      );
    tx.id = Number(info.lastInsertRowid);

    const tags = [...new Set(String(b.tags || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 10);
    for (const t of tags) {
      db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').run(t.slice(0, 40));
      const tag = db.prepare('SELECT id FROM tags WHERE name = ?').get(t.slice(0, 40));
      db.prepare('INSERT OR IGNORE INTO story_tags (story_id, tag_id) VALUES (?,?)').run(tx.id, tag.id);
    }
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch {}
    console.error(e);
    return fail(500, 'Could not save the story');
  }

  res.status(201).json({
    story: db.prepare('SELECT id, title, media_type, status, created_at FROM stories WHERE id = ?').get(tx.id),
  });
});

module.exports = router;
