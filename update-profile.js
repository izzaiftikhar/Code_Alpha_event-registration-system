// Runs when the server starts; only fills empty or old short text, so later edits are kept.
const db = require('./src/db');
const profile = {
  title: 'Event Organizer',
  bio: 'Daniel Carter is an event organizer who believes a good event begins long before the doors open. He brings together planning, venues, suppliers and guest care so that conferences, workshops and community gatherings feel welcoming, well paced and easy to enjoy.',
  experience: 'Daniel coordinates conferences, networking evenings, workshops and community gatherings from the first idea to the final guest. His work covers venue selection, supplier communication, event schedules and registration management. On the day he leads the team and supports guests, and afterwards he reviews feedback to improve the next event.',
  qualifications: [
    'Diploma in Event Management, covering planning, budgeting and on-site delivery',
    'Certificate in Project Management, covering timelines, teams and vendors',
    'Event Safety and Risk Management training, covering crowd care and contingency plans'
  ].join('\n'),
  contributions: [
    'Coordinated professional networking events that help attendees meet and connect.',
    'Planned skills-development workshops with clear, practical schedules.',
    'Designed a simple attendee registration workflow.',
    'Introduced an event feedback and evaluation process.',
    'Created an event coordination checklist for the team.'
  ].join('\n'),
  specializations: ['Conferences', 'Networking Evenings', 'Workshops & Training', 'Community Gatherings', 'Corporate Events', 'Seminars & Panel Discussions', 'Exhibitions & Trade Shows', 'Social & Cultural Events'].join('\n')
};

db.prepare('INSERT OR IGNORE INTO organizer_profiles (user_id) VALUES (1)').run();
const row = db.prepare('SELECT * FROM organizer_profiles WHERE user_id = 1').get();
const oldText = /^(Plans and coordinates|Daniel plans and|DEMO)/i;
const replaceOld = oldText.test(row.bio);
let filled = 0;
for (const [field, value] of Object.entries(profile)) {
  if (row[field].trim() && !replaceOld) continue;
  db.prepare(`UPDATE organizer_profiles SET ${field} = ? WHERE user_id = 1`).run(value);
  filled++;
}
const oldAreas = 'Conferences\nNetworking evenings\nWorkshops\nCommunity gatherings';
db.prepare('UPDATE organizer_profiles SET specializations = ? WHERE user_id = 1 AND specializations = ?').run(profile.specializations, oldAreas);
db.prepare("UPDATE organizer_profiles SET title = 'Event Organizer' WHERE user_id = 1 AND title LIKE '%founder%'").run();
db.prepare("UPDATE organizer_profiles SET bio = replace(bio, 'the founder of Gather and an event organizer', 'an event organizer') WHERE user_id = 1").run();
db.prepare("UPDATE users SET name = 'Daniel Carter' WHERE id = 1 AND name = 'Event Organizer'").run();
console.log(`Filled ${filled} organizer profile fields.`);
