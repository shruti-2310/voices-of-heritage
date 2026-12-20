const express = require('express');
const db = require('../db');
const storage = require('../storage');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireRole('admin'));

const n = (sql, ...a) => db.prepare(sql).get(...a).n;
const clean = (v, max) => { const s = (v ?? '').toString().trim(); return s ? s.slice(0, max) : null; };

// ---- KPIs -------------------------------------------------------------
router.get('/stats', (req, res) => {
  const approved = n("SELECT COUNT(*) n FROM stories WHERE status='approved'");
  const rejected = n("SELECT COUNT(*) n FROM stories WHERE status='rejected'");
  const pending = n("SELECT COUNT(*) n FROM stories WHERE status='pending'");
  const by = (col) => db.prepare(
    `SELECT ${col} AS name, COUNT(*) AS count FROM stories WHERE status='approved' AND ${col} IS NOT NULL
     GROUP BY ${col} ORDER BY count DESC LIMIT 8`).all();

  res.json({
    stories: { total: approved + rejected + pending, approved, pending, rejected },
    approval_rate: approved + rejected ? Math.round((approved / (approved + rejected)) * 100) : null,
    users: {
      contributors: n("SELECT COUNT(*) n FROM users WHERE role='contributor'"),
      active_contributors: n("SELECT COUNT(DISTINCT user_id) n FROM stories"),
      listeners: n("SELECT COUNT(*) n FROM users WHERE role='listener'"),
    },
    satisfaction: (() => {
      const r = db.prepare('SELECT ROUND(AVG(stars), 1) AS avg, COUNT(*) AS count, SUM(stars >= 4) AS happy FROM ratings').get();
      return { average: r.avg, ratings: r.count, satisfied_pct: r.count ? Math.round((r.happy / r.count) * 100) : null };
    })(),
    engagement: {
      plays: n('SELECT COALESCE(SUM(plays),0) n FROM stories'),
      views: n('SELECT COALESCE(SUM(views),0) n FROM stories'),
    },
    top_stories: db.prepare(
      `SELECT id, title, plays, views FROM stories WHERE status='approved' ORDER BY (plays+views) DESC, id DESC LIMIT 5`).all(),
    by_language: by('language'),
    by_region: by('region'),
    by_theme: by('theme'),
  });
});

// ---- Moderation ---------------------------------------------------------
router.get('/stories', (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : null;
  const rows = db.prepare(
    `SELECT s.id, s.title, s.description, s.media_path, s.media_type, s.region, s.language, s.theme,
            s.narrator_name, s.narrator_age_group, s.consent_given, s.status, s.admin_note, s.created_at, s.reviewed_at,
            u.name AS contributor_name, u.email AS contributor_email,
            (SELECT group_concat(t.name, ',') FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id) AS tags
     FROM stories s JOIN users u ON u.id = s.user_id
     ${status ? 'WHERE s.status = ?' : ''}
     ORDER BY s.created_at ASC, s.id ASC`).all(...(status ? [status] : []));
  res.json({
    stories: rows.map(({ tags, media_path, ...r }) => ({ ...r, media_url: storage.mediaUrl(media_path), tags: tags ? tags.split(',') : [] })),
  });
});

router.patch('/stories/:id/review', (req, res) => {
  const { status, note } = req.body || {};
  if (!['approved', 'rejected', 'pending'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const adminNote = clean(note, 500);
  if (status === 'rejected' && !adminNote) return res.status(400).json({ error: 'Please write a reason so the contributor can fix the story' });

  const info = db.prepare(
    "UPDATE stories SET status = ?, admin_note = ?, reviewed_at = CASE WHEN ? = 'pending' THEN NULL ELSE CURRENT_TIMESTAMP END WHERE id = ?"
  ).run(status, status === 'approved' ? null : adminNote, status, req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Story not found' });
  res.json({ ok: true });
});

// ---- Categories -----------------------------------------------------------
router.post('/categories', (req, res) => {
  const type = req.body?.type;
  const name = clean(req.body?.name, 80);
  if (!['region', 'language', 'theme'].includes(type) || !name) return res.status(400).json({ error: 'Type and name are required' });
  try {
    const info = db.prepare('INSERT INTO categories (type, name) VALUES (?, ?)').run(type, name);
    res.status(201).json({ id: Number(info.lastInsertRowid), type, name });
  } catch {
    res.status(409).json({ error: 'That category already exists' });
  }
});

router.delete('/categories/:id', (req, res) => {
  // Stories keep their text value, so removing an option never breaks old stories
  const info = db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Category not found' });
  res.json({ ok: true });
});

// ---- Tags ----------------------------------------------------------------------
router.get('/tags', (req, res) => {
  res.json({
    tags: db.prepare(
      `SELECT t.id, t.name, COUNT(st.story_id) AS uses FROM tags t
       LEFT JOIN story_tags st ON st.tag_id = t.id GROUP BY t.id ORDER BY uses DESC, t.name`).all(),
  });
});

router.post('/tags', (req, res) => {
  const name = clean(req.body?.name, 40)?.toLowerCase().replace(/^#/, '');
  if (!name) return res.status(400).json({ error: 'Tag name is required' });
  const info = db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').run(name);
  if (!info.changes) return res.status(409).json({ error: 'That tag already exists' });
  res.status(201).json({ id: Number(info.lastInsertRowid), name });
});

router.delete('/tags/:id', (req, res) => {
  const info = db.prepare('DELETE FROM tags WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Tag not found' });
  res.json({ ok: true });
});

// ---- Users -------------------------------------------------------------------------
router.get('/users', (req, res) => {
  res.json({
    users: db.prepare(
      `SELECT u.id, u.name, u.email, u.role, u.region, u.language, u.is_active, u.created_at,
              (SELECT COUNT(*) FROM stories s WHERE s.user_id = u.id) AS story_count
       FROM users u ORDER BY u.created_at DESC, u.id DESC`).all(),
  });
});

router.patch('/users/:id', (req, res) => {
  const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin') return res.status(400).json({ error: 'Admin accounts cannot be changed here' });
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(req.body?.is_active ? 1 : 0, target.id);
  res.json({ ok: true });
});

module.exports = router;
