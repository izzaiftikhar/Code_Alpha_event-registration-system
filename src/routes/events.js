const router = require('express').Router();
const db = require('../db');
const { auth, adminOnly } = require('../auth');

const SELECT = `
  SELECT e.*,
    COALESCE((SELECT SUM(attendees) FROM registrations r WHERE r.event_id = e.id AND r.status = 'confirmed'), 0) AS booked
  FROM events e`;
const shape = (e) => e && ({ ...e, spots_left: Math.max(0, e.capacity - e.booked) });

// GET /api/events?q=&category=&upcoming=1
router.get('/', (req, res) => {
  const { q, category, upcoming } = req.query;
  const where = [], args = [];
  if (q) { where.push('(e.title LIKE ? OR e.description LIKE ? OR e.city LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (category && category !== 'All') { where.push('e.category = ?'); args.push(category); }
  if (upcoming === '1') { where.push('e.starts_at >= ?'); args.push(new Date().toISOString()); }
  const sql = `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY e.starts_at ASC`;
  res.json(db.prepare(sql).all(...args).map(shape));
});

router.get('/categories', (_req, res) =>
  res.json(db.prepare('SELECT DISTINCT category FROM events ORDER BY category').all().map((r) => r.category)));

router.get('/:id', (req, res) => {
  const e = db.prepare(`${SELECT} WHERE e.id = ?`).get(req.params.id);
  if (!e) return res.status(404).json({ error: 'Event not found.' });
  res.json(shape(e));
});

function validate(b) {
  if (!b.title || !b.description || !b.category || !b.venue || !b.city || !b.starts_at)
    return 'Title, description, category, venue, city and start time are required.';
  if (isNaN(Date.parse(b.starts_at))) return 'Start time is not a valid date.';
  if (!(Number(b.capacity) > 0)) return 'Capacity must be at least 1.';
  if (Number(b.price) < 0) return 'Price cannot be negative.';
  return null;
}

router.post('/', auth, adminOnly, (req, res) => {
  const b = req.body || {}; const err = validate(b);
  if (err) return res.status(400).json({ error: err });
  const info = db.prepare(`INSERT INTO events (title,description,category,venue,city,starts_at,capacity,price,image,organizer_id)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(b.title, b.description, b.category, b.venue, b.city,
    new Date(b.starts_at).toISOString(), Number(b.capacity), Number(b.price || 0), b.image || null, req.user.id);
  res.status(201).json(shape(db.prepare(`${SELECT} WHERE e.id = ?`).get(info.lastInsertRowid)));
});

router.put('/:id', auth, adminOnly, (req, res) => {
  const cur = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Event not found.' });
  const b = { ...cur, ...req.body }; const err = validate(b);
  if (err) return res.status(400).json({ error: err });
  db.prepare(`UPDATE events SET title=?,description=?,category=?,venue=?,city=?,starts_at=?,capacity=?,price=?,image=? WHERE id=?`)
    .run(b.title, b.description, b.category, b.venue, b.city, new Date(b.starts_at).toISOString(),
      Number(b.capacity), Number(b.price || 0), b.image || null, req.params.id);
  res.json(shape(db.prepare(`${SELECT} WHERE e.id = ?`).get(req.params.id)));
});

router.delete('/:id', auth, adminOnly, (req, res) => {
  const info = db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Event not found.' });
  res.json({ ok: true });
});

router.get('/:id/registrations', auth, adminOnly, (req, res) => {
  res.json(db.prepare(`SELECT id, full_name, email, phone, attendees, notes, status, created_at
    FROM registrations WHERE event_id = ? ORDER BY created_at DESC`).all(req.params.id));
});

// Submit a registration (any logged-in user)
router.post('/:id/register', auth, (req, res) => {
  const { full_name, email, phone, attendees = 1, notes } = req.body || {};
  const n = parseInt(attendees, 10);
  if (!full_name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || ''))
    return res.status(400).json({ error: 'Enter your full name and a valid email.' });
  if (!(n >= 1 && n <= 10)) return res.status(400).json({ error: 'You can register 1 to 10 attendees at a time.' });

  const run = db.transaction(() => {
    const ev = db.prepare(`${SELECT} WHERE e.id = ?`).get(req.params.id);
    if (!ev) return { code: 404, error: 'Event not found.' };
    if (new Date(ev.starts_at) < new Date()) return { code: 400, error: 'This event has already started.' };
    const existing = db.prepare('SELECT * FROM registrations WHERE user_id = ? AND event_id = ?').get(req.user.id, ev.id);
    if (existing && existing.status === 'confirmed') return { code: 409, error: 'You are already registered for this event.' };
    const left = ev.capacity - ev.booked;
    if (n > left) return { code: 409, error: left <= 0 ? 'This event is sold out.' : `Only ${left} spot(s) left.` };
    let id;
    if (existing) {
      db.prepare(`UPDATE registrations SET full_name=?,email=?,phone=?,attendees=?,notes=?,status='confirmed',cancelled_at=NULL,created_at=datetime('now') WHERE id=?`)
        .run(full_name.trim(), email, phone || null, n, notes || null, existing.id);
      id = existing.id;
    } else {
      id = db.prepare('INSERT INTO registrations (user_id,event_id,full_name,email,phone,attendees,notes) VALUES (?,?,?,?,?,?,?)')
        .run(req.user.id, ev.id, full_name.trim(), email, phone || null, n, notes || null).lastInsertRowid;
    }
    return { code: 201, body: db.prepare('SELECT * FROM registrations WHERE id = ?').get(id) };
  });
  const out = run();
  if (out.error) return res.status(out.code).json({ error: out.error });
  res.status(201).json(out.body);
});

module.exports = router;
