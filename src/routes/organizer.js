const router = require('express').Router();
const db = require('../db');
const { auth, adminOnly } = require('../auth');

const ORGANIZER_ID = 1;

db.exec(`
  CREATE TABLE IF NOT EXISTS organizer_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    photo_url TEXT NOT NULL DEFAULT '',
    qualifications TEXT NOT NULL DEFAULT '',
    experience TEXT NOT NULL DEFAULT '',
    specializations TEXT NOT NULL DEFAULT '',
    contributions TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    linkedin_url TEXT NOT NULL DEFAULT '',
    instagram_url TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const columns = db.prepare('PRAGMA table_info(organizer_profiles)').all().map(c => c.name);
if (!columns.includes('contributions')) {
  db.exec("ALTER TABLE organizer_profiles ADD COLUMN contributions TEXT NOT NULL DEFAULT ''");
}

function getProfile() {
  const profile = db.prepare(`
    SELECT u.id, u.name, p.title, p.bio, p.photo_url,
      p.qualifications, p.experience, p.specializations,
      p.contributions, p.website, p.linkedin_url,
      p.instagram_url, p.updated_at
    FROM users u
    LEFT JOIN organizer_profiles p ON p.user_id = u.id
    WHERE u.id = ?
  `).get(ORGANIZER_ID);

  if (!profile) return null;

  const events = db.prepare(`
    SELECT id, title, category, city, venue, starts_at, image
    FROM events WHERE organizer_id = ?
    ORDER BY starts_at ASC
  `).all(ORGANIZER_ID);

  return { ...profile, events };
}

router.get('/profile', (_req, res) => {
  const profile = getProfile();
  if (!profile) return res.status(404).json({ error: 'Organizer not found.' });
  res.json(profile);
});

function clean(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function validUrl(value) {
  if (!value) return true;
  if (/^\/images\/[a-zA-Z0-9._/-]+$/.test(value) && !value.includes('..')) return true;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

router.put('/profile', auth, adminOnly, (req, res) => {
  if (req.user.id !== ORGANIZER_ID) {
    return res.status(403).json({ error: 'Only the account that owns this organizer profile can edit it.' });
  }

  const b = req.body || {};
  const profile = {
    name: clean(b.name, 120),
    title: clean(b.title, 120),
    bio: clean(b.bio, 3000),
    photo_url: clean(b.photo_url, 1000),
    qualifications: clean(b.qualifications, 2000),
    experience: clean(b.experience, 2000),
    specializations: clean(b.specializations, 1000),
    contributions: clean(b.contributions, 3000),
    website: clean(b.website, 500),
    linkedin_url: clean(b.linkedin_url, 500),
    instagram_url: clean(b.instagram_url, 500)
  };

  if (!profile.name) {
    return res.status(400).json({ error: 'Organizer name is required.' });
  }

  for (const field of ['photo_url', 'website', 'linkedin_url', 'instagram_url']) {
    if (!validUrl(profile[field])) {
      return res.status(400).json({ error: `Please enter a valid image path or HTTP/HTTPS URL for ${field.replace('_', ' ')}.` });
    }
  }

  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(profile.name, ORGANIZER_ID);

  db.prepare(`
    INSERT INTO organizer_profiles (
      user_id, title, bio, photo_url, qualifications,
      experience, specializations, contributions,
      website, linkedin_url, instagram_url, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      title = excluded.title,
      bio = excluded.bio,
      photo_url = excluded.photo_url,
      qualifications = excluded.qualifications,
      experience = excluded.experience,
      specializations = excluded.specializations,
      contributions = excluded.contributions,
      website = excluded.website,
      linkedin_url = excluded.linkedin_url,
      instagram_url = excluded.instagram_url,
      updated_at = datetime('now')
  `).run(
    ORGANIZER_ID, profile.title, profile.bio, profile.photo_url,
    profile.qualifications, profile.experience, profile.specializations,
    profile.contributions, profile.website, profile.linkedin_url,
    profile.instagram_url
  );

  res.json({ message: 'Organizer profile updated.', profile: getProfile() });
});

module.exports = router;
