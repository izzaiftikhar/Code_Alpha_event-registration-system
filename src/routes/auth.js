const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { sign, auth } = require('../auth');

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');

router.post('/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !emailOk(email) || !password || password.length < 6)
    return res.status(400).json({ error: 'Enter a name, a valid email and a password of 6+ characters.' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email.toLowerCase()))
    return res.status(409).json({ error: 'That email is already registered. Try logging in.' });
  const info = db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)')
    .run(name.trim(), email.toLowerCase(), bcrypt.hashSync(password, 10));
  const user = db.prepare('SELECT id,name,email,kind AS role FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ token: sign(user), user });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get((email || '').toLowerCase());
  if (!row || !bcrypt.compareSync(password || '', row.password_hash))
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  if (!row.active) return res.status(403).json({ error: 'This account has been deactivated.' });
  const user = { id: row.id, name: row.name, email: row.email, role: row.kind };
  res.json({ token: sign(user), user });
});

router.get('/me', auth, (req, res) => {
  const user = db.prepare('SELECT id,name,email,kind AS role FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(401).json({ error: 'Account not found.' });
  res.json({ user });
});

router.put('/me', auth, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 120);
  const { current_password, new_password } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Enter your name.' });
  if (new_password) {
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (new_password.length < 6) return res.status(400).json({ error: 'New password needs 6+ characters.' });
    if (!bcrypt.compareSync(current_password || '', row.password_hash))
      return res.status(400).json({ error: 'Current password is incorrect.' });
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(new_password, 10), req.user.id);
  }
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  res.json({ name });
});

module.exports = router;
