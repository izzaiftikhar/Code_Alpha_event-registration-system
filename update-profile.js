// Runs when the server starts; only replaces the old short text, so later edits are kept.
const db = require('./src/db');
const profile = {
  title: 'Founder and Event Organizer',
  bio: 'Daniel Carter is the founder of Gather and an event organizer who believes a good event begins long before the doors open. He brings together planning, venues, suppliers and guest care so that conferences, workshops and community gatherings feel welcoming, well paced and easy to enjoy.',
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
  ].join('\n')
};
const result = db.prepare('UPDATE organizer_profiles SET title=@title, bio=@bio, experience=@experience, qualifications=@qualifications, contributions=@contributions WHERE bio LIKE \'Plans and coordinates%\' OR bio LIKE \'Daniel plans and%\' OR bio LIKE \'DEMO%\'').run(profile);
console.log(`Updated ${result.changes} profile(s).`);
