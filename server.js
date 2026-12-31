const express = require('express');
const path = require('path');
require('./src/db');
require('./src/seed');
require('./src/add-events');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Slow down password guessing: 20 tries per address every 15 minutes
const tries = new Map();
app.post(['/api/auth/login', '/api/auth/register'], (req, res, next) => {
  const ip = req.headers['x-forwarded-for'] || req.ip, t = tries.get(ip);
  if (!t || Date.now() > t.until) tries.set(ip, { n: 1, until: Date.now() + 9e5 });
  else if (++t.n > 20) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  next();
});
app.use('/api/notifications', require('./src/routes/notifications'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/events', require('./src/routes/events'));
app.use('/api/registrations', require('./src/routes/registrations'));
app.use('/api/organizer', require('./src/routes/organizer'));
require('./update-profile');

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Something went wrong on our side.' }); });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Event Registration System running at http://localhost:${PORT}`));

