const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const db = require('../db');
const storage = require('../storage');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const MAX_MB = 100; // Cloudinary free plan limit for audio/video

// Uploads land in the OS temp folder first, are validated, then sent to cloud storage
const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.webm';
      cb(null, `voh-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^(audio|video)\//.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only audio or video files are allowed'));
  },
});

// Story ids must be numbers
router.param('id', (req, res, next, value) =>
  /^\d{1,9}$/.test(value) ? next() : res.status(404).json({ error: 'Story not found' }));

function clean(v, max = 500) {
  const s = (v ?? '').toString().trim();
  return s ? s.slice(0, max) : null;
}

const BASE_SELECT = `
  SELECT s.*, u.name AS contributor_name,
    (SELECT string_agg(t.name, ',') FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id) AS tags,
    (SELECT ROUND(AVG(stars), 1) FROM ratings r WHERE r.story_id = s.id) AS avg_rating,
    (SELECT COUNT(*) FROM ratings r WHERE r.story_id = s.id) AS rating_count
  FROM stories s JOIN users u ON u.id = s.user_id`;

const isPrivileged = (viewer, row) => !!viewer && (viewer.role === 'admin' || viewer.id === row.user_id);

// Shape a DB row for the API. Admin notes/ownership info only for owner or admin.
function shape(row, viewer) {
  if (!row) return null;
  const { tags, media_path, ...rest } = row;
  if (!isPrivileged(viewer, row)) { delete rest.admin_note; delete rest.user_id; }
  return {
    ...rest,
    storyteller_id: row.user_id, // public id used for the storyteller profile page
    media_url: storage.mediaUrl(media_path),
    thumb_url: row.media_type === 'video' ? `/api/media/${media_path}/thumb` : null,
    tags: tags ? tags.split(',') : [],
  };
}

async function saveTags(t, storyId, raw) {
  await t.run('DELETE FROM story_tags WHERE story_id = ?', storyId);
  const tags = [...new Set(String(raw || '').split(',').map((x) => x.trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 10);
  for (const name of tags) {
    await t.run('INSERT INTO tags (name) VALUES (?) ON CONFLICT DO NOTHING', name);
    await t.run('INSERT INTO story_tags (story_id, tag_id) SELECT ?::int, id FROM tags WHERE name = ? ON CONFLICT DO NOTHING', storyId, name);
  }
}

// Public: archive numbers for the home page
router.get('/public-stats', async (req, res) => {
  res.json(await db.get(
    `SELECT COUNT(*) AS stories, COUNT(DISTINCT user_id) AS contributors,
            COUNT(DISTINCT language) AS languages, COALESCE(SUM(plays), 0) AS plays
     FROM stories WHERE status = 'approved'`));
});

// Public: search & filter approved stories
router.get('/stories', async (req, res) => {
  const { q, region, language, theme, type, tag, sort = 'newest' } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(48, Math.max(1, parseInt(req.query.limit) || 12));

  const where = ["s.status = 'approved'"];
  const args = [];
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push(`(s.title ILIKE ? OR s.description ILIKE ? OR s.narrator_name ILIKE ? OR s.region ILIKE ?
      OR EXISTS (SELECT 1 FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id AND t.name ILIKE ?))`);
    args.push(like, like, like, like, like);
  }
  if (region) { where.push('s.region = ?'); args.push(region); }
  if (language) { where.push('s.language = ?'); args.push(language); }
  if (theme) { where.push('s.theme = ?'); args.push(theme); }
  if (['audio', 'video'].includes(type)) { where.push('s.media_type = ?'); args.push(type); }
  // footage = open-licensed clips, ai = AI-generated, interview = recordings by storytellers themselves
  const { source } = req.query;
  if (source === 'interview') where.push("(s.source_type IS NULL OR s.source_type = 'interview')");
  else if (['footage', 'ai'].includes(source)) { where.push('s.source_type = ?'); args.push(source); }
  if (tag) {
    where.push('EXISTS (SELECT 1 FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id AND t.name = ?)');
    args.push(String(tag).toLowerCase());
  }

  const order = {
    newest: 's.created_at DESC, s.id DESC',
    oldest: 's.created_at ASC, s.id ASC',
    popular: '(s.plays + s.views) DESC, s.id DESC',
    rating: '(SELECT COALESCE(AVG(stars), 0) FROM ratings r WHERE r.story_id = s.id) DESC, s.id DESC',
  }[sort] || 's.created_at DESC, s.id DESC';
  const clause = where.join(' AND ');

  const [count, rows] = await Promise.all([
    db.get(`SELECT COUNT(*) AS n FROM stories s WHERE ${clause}`, ...args),
    db.all(`${BASE_SELECT} WHERE ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`, ...args, limit, (page - 1) * limit),
  ]);
  res.json({ stories: rows.map((r) => shape(r, null)), total: count.n, page, pages: Math.max(1, Math.ceil(count.n / limit)) });
});

// Contributor: own stories (any status)
router.get('/stories/mine', requireAuth, requireRole('contributor'), async (req, res) => {
  const rows = await db.all(`${BASE_SELECT} WHERE s.user_id = ? ORDER BY s.created_at DESC, s.id DESC`, req.user.id);
  res.json({ stories: rows.map((r) => shape(r, req.user)) });
});

// One story. Approved = public. Pending/rejected = owner or admin only.
router.get('/stories/:id', optionalAuth, async (req, res) => {
  const row = await db.get(`${BASE_SELECT} WHERE s.id = ?`, req.params.id);
  if (!row || (row.status !== 'approved' && !isPrivileged(req.user, row))) return res.status(404).json({ error: 'Story not found' });
  const story = shape(row, req.user);
  const mine = req.user ? await db.get('SELECT stars FROM ratings WHERE story_id = ? AND user_id = ?', row.id, req.user.id) : null;
  story.my_rating = mine?.stars ?? null;
  res.json({ story });
});

// Any logged-in user can rate a published story 1-5 (not their own). Rating again updates it.
router.post('/stories/:id/rate', requireAuth, async (req, res) => {
  const stars = Number(req.body?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: 'Rating must be 1 to 5 stars' });
  const row = await db.get("SELECT id, user_id FROM stories WHERE id = ? AND status = 'approved'", req.params.id);
  if (!row) return res.status(404).json({ error: 'Story not found' });
  if (row.user_id === req.user.id) return res.status(403).json({ error: 'You cannot rate your own story' });

  await db.run(
    `INSERT INTO ratings (story_id, user_id, stars) VALUES (?,?,?)
     ON CONFLICT (story_id, user_id) DO UPDATE SET stars = excluded.stars, created_at = ${db.NOW}`,
    row.id, req.user.id, stars);
  const agg = await db.get('SELECT ROUND(AVG(stars), 1) AS avg_rating, COUNT(*) AS rating_count FROM ratings WHERE story_id = ?', row.id);
  res.json({ ...agg, my_rating: stars });
});

// Media files: approved = public; pending/rejected = owner or admin only.
// Looked up by exact stored name, so no path tricks are possible.
router.get('/media/:file', optionalAuth, async (req, res) => {
  const row = await db.get('SELECT user_id, status FROM stories WHERE media_path = ?', req.params.file);
  if (!row || (row.status !== 'approved' && !isPrivileged(req.user, row))) return res.status(404).json({ error: 'File not found' });
  await storage.send(req, res, req.params.file, row.status === 'approved');
});

// Still image for a video card. Published videos only.
router.get('/media/:file/thumb', async (req, res) => {
  const row = await db.get("SELECT media_type FROM stories WHERE media_path = ? AND status = 'approved'", req.params.file);
  if (!row || row.media_type !== 'video') return res.status(404).json({ error: 'File not found' });
  res.set('Cache-Control', 'public, max-age=3600');
  res.redirect(302, storage.thumbUrl(req.params.file));
});

// Public profile of a storyteller with their published stories
router.get('/storytellers/:id', async (req, res) => {
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ error: 'Storyteller not found' });
  const u = await db.get("SELECT id, name, region, language, age_group, created_at FROM users WHERE id = ? AND role = 'contributor' AND is_active = 1", req.params.id);
  if (!u) return res.status(404).json({ error: 'Storyteller not found' });
  const rows = await db.all(`${BASE_SELECT} WHERE s.user_id = ? AND s.status = 'approved' ORDER BY s.created_at DESC, s.id DESC`, u.id);
  if (!rows.length) return res.status(404).json({ error: 'Storyteller not found' });
  res.json({ storyteller: u, stories: rows.map((x) => shape(x, null)) });
});

// Engagement counters (approved stories only)
router.post('/stories/:id/view', async (req, res) => {
  await db.run("UPDATE stories SET views = views + 1 WHERE id = ? AND status = 'approved'", req.params.id);
  res.json({ ok: true });
});
router.post('/stories/:id/play', async (req, res) => {
  await db.run("UPDATE stories SET plays = plays + 1 WHERE id = ? AND status = 'approved'", req.params.id);
  res.json({ ok: true });
});

// Owner edits details. Any edit sends the story back for review.
router.put('/stories/:id', requireAuth, requireRole('contributor'), async (req, res) => {
  const row = await db.get('SELECT id FROM stories WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'Story not found' });
  const b = req.body || {};
  const title = clean(b.title, 150);
  if (!title) return res.status(400).json({ error: 'Story title is required' });

  await db.tx(async (t) => {
    await t.run(
      `UPDATE stories SET title=?, description=?, region=?, language=?, theme=?, narrator_name=?, narrator_age_group=?,
       status='pending', admin_note=NULL, reviewed_at=NULL WHERE id=?`,
      title, clean(b.description, 3000), clean(b.region, 100), clean(b.language, 100), clean(b.theme, 100),
      clean(b.narrator_name, 100), clean(b.narrator_age_group, 50), row.id);
    await saveTags(t, row.id, b.tags);
  });
  res.json({ story: shape(await db.get(`${BASE_SELECT} WHERE s.id = ?`, row.id), req.user) });
});

// Owner (or admin) deletes a story and its media file
router.delete('/stories/:id', requireAuth, async (req, res) => {
  const row = await db.get('SELECT * FROM stories WHERE id = ?', req.params.id);
  if (!row || !isPrivileged(req.user, row)) return res.status(404).json({ error: 'Story not found' });
  await db.run('DELETE FROM stories WHERE id = ?', row.id);
  await storage.remove(row.media_path);
  res.json({ ok: true });
});

// Public: dropdown options (regions, languages, themes)
router.get('/categories', async (req, res) => {
  const rows = await db.all('SELECT id, type, name FROM categories ORDER BY name');
  const out = { region: [], language: [], theme: [] };
  rows.forEach((r) => out[r.type].push({ id: r.id, name: r.name }));
  res.json(out);
});

// Contributor: submit a story for review
router.post('/stories', requireAuth, requireRole('contributor'), upload.single('media'), async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'Please record or choose an audio/video file' });
  const dropTemp = () => fs.rm(file.path, { force: true }, () => {});
  const fail = (code, msg) => { dropTemp(); return res.status(code).json({ error: msg }); };

  const b = req.body || {};
  const title = clean(b.title, 150);
  if (!title) return fail(400, 'Story title is required');
  if (!['1', 'true', 'on'].includes(String(b.consent))) return fail(400, 'Narrator consent is required before submitting');

  const media_type = file.mimetype.startsWith('video/') && b.media_type !== 'audio' ? 'video' : 'audio';

  let stored, duration = null;
  try {
    ({ name: stored, duration } = await storage.uploadInfo(file.path));
  } catch (e) {
    console.error('Upload failed:', e.message);
    return fail(e.http_code === 400 ? 400 : 502,
      e.http_code === 400 ? 'This file could not be read as audio or video' : 'Could not store the file. Please try again.');
  }
  dropTemp();

  let id;
  try {
    id = await db.tx(async (t) => {
      const row = await t.get(
        `INSERT INTO stories
         (user_id, title, description, media_path, media_type, region, language, theme,
          narrator_name, narrator_age_group, consent_given, duration_seconds)
         VALUES (?,?,?,?,?,?,?,?,?,?,1,?) RETURNING id`,
        req.user.id, title, clean(b.description, 3000), stored, media_type,
        clean(b.region, 100), clean(b.language, 100), clean(b.theme, 100),
        clean(b.narrator_name, 100), clean(b.narrator_age_group, 50), duration);
      await saveTags(t, row.id, b.tags);
      return row.id;
    });
  } catch (e) {
    console.error(e);
    await storage.remove(stored);
    return res.status(500).json({ error: 'Could not save the story' });
  }

  res.status(201).json({ story: await db.get('SELECT id, title, media_type, status, created_at FROM stories WHERE id = ?', id) });
});

module.exports = router;
