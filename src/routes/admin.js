const router = require('express').Router();
const db = require('../db');
const { auth, superOnly } = require('../auth');
router.use(auth, superOnly);

router.get('/users', (_req, res) =>
  res.json(db.prepare('SELECT id, name, email, kind AS role, active, created_at FROM users ORDER BY id').all()));

router.patch('/users/:id', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found.' });
  if (u.id === req.user.id) return res.status(400).json({ error: 'You cannot change your own account here.' });
  const role = req.body.role ?? u.kind, active = req.body.active ?? u.active;
  if (!['attendee', 'organizer', 'admin'].includes(role)) return res.status(400).json({ error: 'Unknown role.' });
  db.prepare('UPDATE users SET kind = ?, active = ? WHERE id = ?').run(role, active ? 1 : 0, u.id);
  res.json({ ok: true });
});

module.exports = router;
