const express = require('express');
const path = require('path');
require('./src/db');
require('./src/seed');
require('./src/add-events');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/events', require('./src/routes/events'));
app.use('/api/registrations', require('./src/routes/registrations'));
app.use('/api/organizer', require('./src/routes/organizer'));
require('./update-profile');

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Something went wrong on our side.' }); });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Event Registration System running at http://localhost:${PORT}`));

