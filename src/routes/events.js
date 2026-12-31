const router = require('express').Router();
const db = require('../db');
const { auth, adminOnly } = require('../auth');

const SELECT = `
  SELECT e.*,
    COALESCE((SELECT SUM(attendees) FROM registrations r WHERE r.event_id = e.id AND r.status = 'confirmed'), 0) AS booked
  FROM events e`;
// Uploaded pictures are served by their own URL so the event list stays small
const shape = (e) => e && ({ ...e, image: e.image?.startsWith('data:') ? `/api/events/${e.id}/image?v=${e.image.length}` : e.image, spots_left: Math.max(0, e.capacity - e.booked) });

// GET /api/events?q=&category=&upcoming=1
router.get('/', (req, res) => {
  const { q, category, upcoming } = req.query;
  const where = ["e.status = 'published'"], args = [];
  if (q) { where.push('(e.title LIKE ? OR e.description LIKE ? OR e.city LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (category && category !== 'All') { where.push('e.category = ?'); args.push(category); }
  if (upcoming === '1') { where.push('e.starts_at >= ?'); args.push(new Date().toISOString()); }
  const sql = `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY e.starts_at ASC`;
  res.json(db.prepare(sql).all(...args).map(shape));
});

const owns = (user, ev) => user.role === 'admin' || ev.organizer_id === user.id;
// Every action on one event is limited to its organizer or an administrator
const mine = (req, res, next) => {
  const ev = db.prepare('SELECT organizer_id FROM events WHERE id = ?').get(req.params.id);
  if (!ev) return res.status(404).json({ error: 'Event not found.' });
  return owns(req.user, ev) ? next() : res.status(403).json({ error: 'You can only manage your own events.' });
};
router.get('/manage', auth, adminOnly, (req, res) =>
  res.json(db.prepare(`${SELECT} ORDER BY e.starts_at`).all().filter((e) => owns(req.user, e)).map(shape)));

router.get('/categories', (_req, res) =>
  res.json(db.prepare('SELECT DISTINCT category FROM events ORDER BY category').all().map((r) => r.category)));

router.get('/:id/image', (req, res) => {
  const row = db.prepare('SELECT image FROM events WHERE id = ?').get(req.params.id);
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(row?.image || '');
  if (!m) return res.status(404).end();
  res.type(m[1]).send(Buffer.from(m[2], 'base64'));
});

router.get('/:id', (req, res) => {
  const e = db.prepare(`${SELECT} WHERE e.id = ?`).get(req.params.id);
  if (!e || e.status === 'draft') return res.status(404).json({ error: 'Event not found.' });
  res.json({ ...shape(e), taken: db.takenSeats(e.id) });
});

function validate(b) {
  if (!b.title || !b.description || !b.category || !b.venue || !b.city || !b.starts_at)
    return 'Title, description, category, venue, city and start time are required.';
  if (isNaN(Date.parse(b.starts_at))) return 'Start time is not a valid date.';
  if (!(Number(b.capacity) > 0)) return 'Capacity must be at least 1.';
  if (Number(b.price) < 0) return 'Price cannot be negative.';
  if (b.status && !['published', 'draft', 'cancelled'].includes(b.status)) return 'Unknown status.';
  if (b.deadline && !(Date.parse(b.deadline) <= Date.parse(b.starts_at))) return 'Deadline must be before the event starts.';
  return null;
}
const extras = (id, b) => db.prepare('UPDATE events SET status = ?, deadline = ? WHERE id = ?')
  .run(b.status || 'published', b.deadline ? new Date(b.deadline).toISOString() : null, id);

router.post('/', auth, adminOnly, (req, res) => {
  const b = req.body || {}; const err = validate(b);
  if (err) return res.status(400).json({ error: err });
  const info = db.prepare(`INSERT INTO events (title,description,category,venue,city,starts_at,capacity,price,image,organizer_id)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(b.title, b.description, b.category, b.venue, b.city,
    new Date(b.starts_at).toISOString(), Number(b.capacity), Number(b.price || 0), b.image || null, req.user.id);
  extras(info.lastInsertRowid, b);
  res.status(201).json(shape(db.prepare(`${SELECT} WHERE e.id = ?`).get(info.lastInsertRowid)));
});

router.put('/:id', auth, adminOnly, mine, (req, res) => {
  const cur = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Event not found.' });
  const b = { ...cur, ...req.body }; const err = validate(b);
  if (err) return res.status(400).json({ error: err });
  if (b.image?.startsWith('/api/events/')) b.image = cur.image;
  if (Number(b.capacity) < Math.max(0, ...db.takenSeats(cur.id)))
    return res.status(400).json({ error: 'Capacity cannot be lower than a seat that is already booked.' });
  db.prepare(`UPDATE events SET title=?,description=?,category=?,venue=?,city=?,starts_at=?,capacity=?,price=?,image=? WHERE id=?`)
    .run(b.title, b.description, b.category, b.venue, b.city, new Date(b.starts_at).toISOString(),
      Number(b.capacity), Number(b.price || 0), b.image || null, req.params.id);
  extras(req.params.id, b);
  res.json(shape(db.prepare(`${SELECT} WHERE e.id = ?`).get(req.params.id)));
});

router.delete('/:id', auth, adminOnly, mine, (req, res) => {
  if (db.takenSeats(req.params.id).length) return res.status(409).json({ error: 'People are registered. Set the status to Cancelled instead.' });
  const info = db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Event not found.' });
  res.json({ ok: true });
});

router.get('/:id/registrations', auth, adminOnly, mine, (req, res) => {
  res.json(db.prepare(`SELECT id, full_name, email, phone, attendees, seats, notes, status, created_at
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
    if (ev.status !== 'published') return { code: 400, error: 'Registration is not open for this event.' };
    if (ev.deadline && new Date(ev.deadline) < new Date()) return { code: 400, error: 'The registration deadline has passed.' };
    const existing = db.prepare('SELECT * FROM registrations WHERE user_id = ? AND event_id = ?').get(req.user.id, ev.id);
    if (existing && existing.status === 'confirmed') return { code: 409, error: 'You are already registered for this event.' };
    const left = ev.capacity - ev.booked;
    if (n > left) return { code: 409, error: left <= 0 ? 'This event is sold out.' : `Only ${left} spot(s) left.` };
    let seats = Array.isArray(req.body.seats) ? [...new Set(req.body.seats.map(Number))] : [];
    if (seats.length) {
      if (seats.length !== n || !seats.every((s) => Number.isInteger(s) && s >= 1 && s <= ev.capacity))
        return { code: 400, error: `Pick exactly ${n} seat(s).` };
      const taken = db.takenSeats(ev.id);
      if (seats.some((s) => taken.includes(s))) return { code: 409, error: 'That seat was just booked. Close this window and pick another.' };
    } else seats = db.freeSeats(ev.id, ev.capacity, n);
    let id;
    if (existing) {
      db.prepare(`UPDATE registrations SET full_name=?,email=?,phone=?,attendees=?,notes=?,status='confirmed',cancelled_at=NULL,created_at=datetime('now') WHERE id=?`)
        .run(full_name.trim(), email, phone || null, n, notes || null, existing.id);
      id = existing.id;
    } else {
      id = db.prepare('INSERT INTO registrations (user_id,event_id,full_name,email,phone,attendees,notes) VALUES (?,?,?,?,?,?,?)')
        .run(req.user.id, ev.id, full_name.trim(), email, phone || null, n, notes || null).lastInsertRowid;
    }
    db.prepare('UPDATE registrations SET seats = ? WHERE id = ?').run(seats.sort((a, b) => a - b).join(','), id);
    return { code: 201, body: db.prepare('SELECT * FROM registrations WHERE id = ?').get(id) };
  });
  const out = run();
  if (out.error) return res.status(out.code).json({ error: out.error });
  res.status(201).json(out.body);
});

module.exports = router;
