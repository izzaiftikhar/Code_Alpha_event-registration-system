const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(process.env.DB_FILE || path.join(__dirname, '..', 'data.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL,
  category     TEXT NOT NULL,
  venue        TEXT NOT NULL,
  city         TEXT NOT NULL,
  starts_at    TEXT NOT NULL,
  capacity     INTEGER NOT NULL CHECK (capacity > 0),
  price        REAL NOT NULL DEFAULT 0,
  image        TEXT,
  organizer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS registrations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  event_id    INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  full_name   TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  attendees   INTEGER NOT NULL DEFAULT 1 CHECK (attendees BETWEEN 1 AND 10),
  notes       TEXT,
  status      TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  cancelled_at TEXT,
  UNIQUE (user_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_reg_event ON registrations(event_id, status);
CREATE INDEX IF NOT EXISTS idx_events_start ON events(starts_at);
`);

// Seats are numbered from the front: 1-10 is row A, 11-20 is row B, and so on.
if (!db.prepare('PRAGMA table_info(registrations)').all().some((c) => c.name === 'seats'))
  db.exec("ALTER TABLE registrations ADD COLUMN seats TEXT NOT NULL DEFAULT ''");

db.takenSeats = (eventId) => db.prepare("SELECT seats FROM registrations WHERE event_id = ? AND status = 'confirmed' AND seats <> ''")
  .all(eventId).flatMap((r) => r.seats.split(',').map(Number));
db.freeSeats = (eventId, capacity, n) => {
  const taken = new Set(db.takenSeats(eventId)), out = [];
  for (let s = 1; s <= capacity && out.length < n; s++) if (!taken.has(s)) out.push(s);
  return out;
};
// Give older bookings a seat too
for (const r of db.prepare("SELECT r.id, r.event_id, r.attendees, e.capacity FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.status = 'confirmed' AND r.seats = ''").all())
  db.prepare('UPDATE registrations SET seats = ? WHERE id = ?').run(db.freeSeats(r.event_id, r.capacity, r.attendees).join(','), r.id);

db.exec(`
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL, ref TEXT, is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (user_id, ref));
CREATE TRIGGER IF NOT EXISTS n_new AFTER INSERT ON registrations BEGIN
  INSERT INTO notifications (user_id, message) SELECT NEW.user_id, 'Registration successful: ' || title FROM events WHERE id = NEW.event_id; END;
CREATE TRIGGER IF NOT EXISTS n_status AFTER UPDATE OF status ON registrations WHEN OLD.status <> NEW.status BEGIN
  INSERT INTO notifications (user_id, message) SELECT NEW.user_id, CASE NEW.status WHEN 'cancelled' THEN 'Registration cancelled: ' ELSE 'Registration successful: ' END || title FROM events WHERE id = NEW.event_id; END;
CREATE TRIGGER IF NOT EXISTS n_event AFTER UPDATE ON events WHEN OLD.title <> NEW.title OR OLD.starts_at <> NEW.starts_at OR OLD.venue <> NEW.venue OR OLD.city <> NEW.city BEGIN
  INSERT INTO notifications (user_id, message) SELECT user_id, 'Event updated: ' || NEW.title FROM registrations WHERE event_id = NEW.id AND status = 'confirmed'; END;
CREATE TRIGGER IF NOT EXISTS n_gone BEFORE DELETE ON events BEGIN
  INSERT INTO notifications (user_id, message) SELECT user_id, 'Event cancelled: ' || OLD.title FROM registrations WHERE event_id = OLD.id AND status = 'confirmed'; END;
`);

const addColumn = (table, name, def) => {
  if (db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === name)) return false;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`); return true;
};
if (addColumn('users', 'kind', "TEXT NOT NULL DEFAULT 'attendee'")) db.exec("UPDATE users SET kind = 'organizer' WHERE role = 'admin'");
addColumn('users', 'active', 'INTEGER NOT NULL DEFAULT 1');
addColumn('events', 'status', "TEXT NOT NULL DEFAULT 'published'");
addColumn('events', 'deadline', 'TEXT');
db.exec(`CREATE TRIGGER IF NOT EXISTS n_cancel AFTER UPDATE OF status ON events WHEN NEW.status = 'cancelled' AND OLD.status <> 'cancelled' BEGIN
  INSERT INTO notifications (user_id, message) SELECT user_id, 'Event cancelled: ' || NEW.title FROM registrations WHERE event_id = NEW.id AND status = 'confirmed'; END;`);

module.exports = db;
