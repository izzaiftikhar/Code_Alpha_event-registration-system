const router = require('express').Router();
const db = require('../db');
const { auth, adminOnly } = require('../auth');

// View my registrations
router.get('/mine', auth, (req, res) => {
  res.json(db.prepare(`
    SELECT r.id, r.event_id, r.attendees, r.seats, r.status, r.created_at, r.full_name, r.email, r.phone, r.notes,
           e.title, e.venue, e.city, e.starts_at, e.image, e.price, e.category
    FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? ORDER BY e.starts_at ASC`).all(req.user.id));
});

// Organizer dashboard numbers
router.get('/stats/summary', auth, adminOnly, (req, res) => {
  const one = (sql) => db.prepare(sql).get();
  if (req.user.role !== 'admin') {
    const r = db.prepare(`SELECT COUNT(*) c, COALESCE(SUM(r.attendees),0) a, COALESCE(SUM(r.attendees*e.price),0) m FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.status='confirmed' AND e.organizer_id=?`).get(req.user.id);
    return res.json({ events: db.prepare('SELECT COUNT(*) c FROM events WHERE organizer_id=?').get(req.user.id).c, registrations: r.c, attendees: r.a, revenue: r.m });
  }
  res.json({
    events: one('SELECT COUNT(*) c FROM events').c,
    users: one(`SELECT COUNT(*) c FROM users WHERE role='user'`).c,
    registrations: one(`SELECT COUNT(*) c FROM registrations WHERE status='confirmed'`).c,
    attendees: one(`SELECT COALESCE(SUM(attendees),0) c FROM registrations WHERE status='confirmed'`).c,
    revenue: one(`SELECT COALESCE(SUM(r.attendees*e.price),0) c FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.status='confirmed'`).c,
  });
});

// Cancel (owner or organizer)
router.delete('/:id', auth, (req, res) => {
  const r = db.prepare(`SELECT r.*, e.starts_at FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = ?`).get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Registration not found.' });
  if (r.user_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'You can only cancel your own registrations.' });
  if (r.status === 'cancelled') return res.status(409).json({ error: 'Already cancelled.' });
  if (new Date(r.starts_at) < new Date()) return res.status(400).json({ error: 'Past events cannot be cancelled.' });
  db.prepare(`UPDATE registrations SET status='cancelled', cancelled_at=datetime('now') WHERE id = ?`).run(r.id);
  res.json({ ok: true, id: r.id, status: 'cancelled' });
});

module.exports = router;
