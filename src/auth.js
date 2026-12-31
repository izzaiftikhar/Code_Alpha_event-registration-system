const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const sign = (u) => jwt.sign({ id: u.id, role: u.role, name: u.name }, SECRET, { expiresIn: '7d' });

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in to continue.' });
  try {
    const { id } = jwt.verify(token, SECRET);
    // The token can outlive the account, for example after data.db is recreated.
    const user = require('./db').prepare('SELECT id, name, kind AS role FROM users WHERE id = ? AND active = 1').get(id);
    if (!user) return res.status(401).json({ error: 'Your session expired. Please log in again.' });
    req.user = user; next();
  }
  catch { res.status(401).json({ error: 'Your session expired. Please log in again.' }); }
}

const adminOnly = (req, res, next) =>
  ['organizer', 'admin'].includes(req.user?.role) ? next() : res.status(403).json({ error: 'Organizer access only.' });

const superOnly = (req, res, next) =>
  req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Administrator access only.' });

module.exports = { sign, auth, adminOnly, superOnly };
