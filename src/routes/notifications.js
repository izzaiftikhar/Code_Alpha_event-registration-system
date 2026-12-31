const router = require('express').Router();
const db = require('../db');
const { auth } = require('../auth');

router.get('/', auth, (req, res) => {
  const now = new Date(), soon = new Date(+now + 48 * 36e5);
  // Reminder for events in the next 48 hours, added once
  db.prepare(`INSERT OR IGNORE INTO notifications (user_id, message, ref)
    SELECT r.user_id, 'Coming up soon: ' || e.title, 'remind-' || e.id FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? AND r.status = 'confirmed' AND e.starts_at BETWEEN ? AND ?`).run(req.user.id, now.toISOString(), soon.toISOString());
  res.json(db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(req.user.id));
});

router.patch('/:id/read', auth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

module.exports = router;
