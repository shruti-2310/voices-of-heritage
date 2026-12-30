const express = require('express');
const db = require('../db');
const storage = require('../storage');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireRole('admin'));
router.param('id', (req, res, next, value) =>
  /^\d{1,9}$/.test(value) ? next() : res.status(404).json({ error: 'Not found' }));

const clean = (v, max) => { const s = (v ?? '').toString().trim(); return s ? s.slice(0, max) : null; };

// ---- KPIs -------------------------------------------------------------
router.get('/stats', async (req, res) => {
  const by = (col) => db.all(
    `SELECT ${col} AS name, COUNT(*) AS count FROM stories WHERE status='approved' AND ${col} IS NOT NULL
     GROUP BY ${col} ORDER BY count DESC LIMIT 8`);

  const [s, u, sat, top, byLanguage, byRegion, byTheme] = await Promise.all([
    db.get(`SELECT COUNT(*) AS total,
              COUNT(*) FILTER (WHERE status='approved') AS approved,
              COUNT(*) FILTER (WHERE status='pending') AS pending,
              COUNT(*) FILTER (WHERE status='rejected') AS rejected,
              COUNT(DISTINCT user_id) AS active_contributors,
              COALESCE(SUM(plays), 0) AS plays, COALESCE(SUM(views), 0) AS views
            FROM stories`),
    db.get(`SELECT COUNT(*) FILTER (WHERE role='contributor') AS contributors,
                   COUNT(*) FILTER (WHERE role='listener') AS listeners FROM users`),
    db.get('SELECT ROUND(AVG(stars), 1) AS avg, COUNT(*) AS count, COUNT(*) FILTER (WHERE stars >= 4) AS happy FROM ratings'),
    db.all(`SELECT id, title, plays, views FROM stories WHERE status='approved' ORDER BY (plays+views) DESC, id DESC LIMIT 5`),
    by('language'), by('region'), by('theme'),
  ]);

  const reviewed = s.approved + s.rejected;
  res.json({
    stories: { total: s.total, approved: s.approved, pending: s.pending, rejected: s.rejected },
    approval_rate: reviewed ? Math.round((s.approved / reviewed) * 100) : null,
    users: { contributors: u.contributors, active_contributors: s.active_contributors, listeners: u.listeners },
    satisfaction: { average: sat.avg, ratings: sat.count, satisfied_pct: sat.count ? Math.round((sat.happy / sat.count) * 100) : null },
    engagement: { plays: s.plays, views: s.views },
    top_stories: top,
    by_language: byLanguage,
    by_region: byRegion,
    by_theme: byTheme,
  });
});

// ---- Moderation ---------------------------------------------------------
router.get('/stories', async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : null;
  const rows = await db.all(
    `SELECT s.id, s.title, s.description, s.media_path, s.media_type, s.region, s.language, s.theme,
            s.narrator_name, s.narrator_age_group, s.consent_given, s.status, s.admin_note, s.created_at, s.reviewed_at,
            u.name AS contributor_name, u.email AS contributor_email,
            (SELECT string_agg(t.name, ',') FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE st.story_id = s.id) AS tags
     FROM stories s JOIN users u ON u.id = s.user_id
     ${status ? 'WHERE s.status = ?' : ''}
     ORDER BY s.created_at ASC, s.id ASC`, ...(status ? [status] : []));
  res.json({
    stories: rows.map(({ tags, media_path, ...r }) => ({ ...r, media_url: storage.mediaUrl(media_path), tags: tags ? tags.split(',') : [] })),
  });
});

router.patch('/stories/:id/review', async (req, res) => {
  const { status, note } = req.body || {};
  if (!['approved', 'rejected', 'pending'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const adminNote = clean(note, 500);
  if (status === 'rejected' && !adminNote) return res.status(400).json({ error: 'Please write a reason so the contributor can fix the story' });

  const changed = await db.run(
    `UPDATE stories SET status = ?, admin_note = ?, reviewed_at = ${status === 'pending' ? 'NULL' : db.NOW} WHERE id = ?`,
    status, status === 'approved' ? null : adminNote, req.params.id);
  if (!changed) return res.status(404).json({ error: 'Story not found' });
  res.json({ ok: true });
});

// ---- Categories -----------------------------------------------------------
router.post('/categories', async (req, res) => {
  const type = req.body?.type;
  const name = clean(req.body?.name, 80);
  if (!['region', 'language', 'theme'].includes(type) || !name) return res.status(400).json({ error: 'Type and name are required' });
  const row = await db.get('INSERT INTO categories (type, name) VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING id', type, name);
  if (!row) return res.status(409).json({ error: 'That category already exists' });
  res.status(201).json({ id: row.id, type, name });
});

router.delete('/categories/:id', async (req, res) => {
  // Stories keep their text value, so removing an option never breaks old stories
  const changed = await db.run('DELETE FROM categories WHERE id = ?', req.params.id);
  if (!changed) return res.status(404).json({ error: 'Category not found' });
  res.json({ ok: true });
});

// ---- Tags ----------------------------------------------------------------------
router.get('/tags', async (req, res) => {
  res.json({
    tags: await db.all(
      `SELECT t.id, t.name, COUNT(st.story_id) AS uses FROM tags t
       LEFT JOIN story_tags st ON st.tag_id = t.id GROUP BY t.id ORDER BY uses DESC, t.name`),
  });
});

router.post('/tags', async (req, res) => {
  const name = clean(req.body?.name, 40)?.toLowerCase().replace(/^#/, '');
  if (!name) return res.status(400).json({ error: 'Tag name is required' });
  const row = await db.get('INSERT INTO tags (name) VALUES (?) ON CONFLICT DO NOTHING RETURNING id', name);
  if (!row) return res.status(409).json({ error: 'That tag already exists' });
  res.status(201).json({ id: row.id, name });
});

router.delete('/tags/:id', async (req, res) => {
  const changed = await db.run('DELETE FROM tags WHERE id = ?', req.params.id);
  if (!changed) return res.status(404).json({ error: 'Tag not found' });
  res.json({ ok: true });
});

// ---- Users -------------------------------------------------------------------------
router.get('/users', async (req, res) => {
  res.json({
    users: await db.all(
      `SELECT u.id, u.name, u.email, u.role, u.region, u.language, u.is_active, u.created_at,
              (SELECT COUNT(*) FROM stories s WHERE s.user_id = u.id) AS story_count
       FROM users u ORDER BY u.created_at DESC, u.id DESC`),
  });
});

router.patch('/users/:id', async (req, res) => {
  const target = await db.get('SELECT id, role FROM users WHERE id = ?', req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin') return res.status(400).json({ error: 'Admin accounts cannot be changed here' });
  await db.run('UPDATE users SET is_active = ? WHERE id = ?', req.body?.is_active ? 1 : 0, target.id);
  res.json({ ok: true });
});

module.exports = router;
