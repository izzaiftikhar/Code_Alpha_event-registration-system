const bcrypt = require('bcryptjs');
const db = require('./db');

const day = (n, h = 18) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

if (!db.prepare('SELECT 1 FROM users WHERE email = ?').get('admin@events.com')) {
  db.prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)')
    .run('Event Organizer', 'admin@events.com', bcrypt.hashSync('Admin@123', 10), 'admin');
  db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)')
    .run('Demo Guest', 'guest@events.com', bcrypt.hashSync('Guest@123', 10));
}

db.prepare("UPDATE users SET kind = 'organizer' WHERE email = 'admin@events.com' AND kind = 'attendee'").run();
const { ADMIN_EMAIL: ae, ADMIN_PASSWORD: ap } = process.env;
if (ae && ap && ap.length >= 8 && !db.prepare('SELECT 1 FROM users WHERE email = ?').get(ae.toLowerCase()))
  db.prepare("INSERT INTO users (name,email,password_hash,kind) VALUES ('Administrator',?,?,'admin')").run(ae.toLowerCase(), bcrypt.hashSync(ap, 10));

if (db.prepare('SELECT COUNT(*) c FROM events').get().c === 0) {
  const ins = db.prepare(`INSERT INTO events (title,description,category,venue,city,starts_at,capacity,price,image,organizer_id)
    VALUES (?,?,?,?,?,?,?,?,?,1)`);
  [
    ['Neon Horizons Live', 'An open-air night of electronic and indie acts under a canopy of light. Four stages, one skyline, and a closing set that runs past midnight.', 'Music', 'Skyline Arena', 'Lahore', day(9, 20), 500, 45, U('photo-1501386761578-eac5c94b800a')],
    ['Future of Software Summit', 'Two tracks on AI engineering, cloud architecture and developer tooling, led by engineers who ship at scale. Includes lunch and a speaker meet-up.', 'Conference', 'Grand Convention Centre', 'Islamabad', day(14, 9), 300, 120, U('photo-1540575467063-178a50c2df87')],
    ['Backend Bootcamp Weekend', 'Build and deploy a production REST API in a day: routing, databases, auth, testing and CI. Bring a laptop; mentors stay until you ship.', 'Workshop', 'Innovation Hub', 'Faisalabad', day(6, 10), 40, 35, U('photo-1517048676732-d65bc937f952')],
    ['Smoke & Spice Food Festival', 'Forty kitchens, live fire, street desserts and a chefs\u2019 table. Tickets cover entry and eight tasting tokens.', 'Food', 'Riverside Gardens', 'Karachi', day(12, 16), 800, 20, U('photo-1555939594-58d7cb561ad1')],
    ['Quiet Light: Photography Exhibition', 'Sixty large-format prints from nine photographers, with a guided walk-through at 7 pm and a conversation with the curator.', 'Art', 'Atelier Gallery', 'Lahore', day(4, 17), 120, 0, U('photo-1518998053901-5348d3961a04')],
    ['Startup Pitch Night', 'Ten founders, five minutes each, one panel of investors. Stay for networking and a live audience vote.', 'Business', 'Venture Hall', 'Islamabad', day(20, 18), 200, 15, U('photo-1505373877841-8d25f7d46678')],
    ['Sunrise Yoga & Breathwork', 'A slow morning session on the lawn followed by herbal tea and a short guided meditation. All levels welcome.', 'Wellness', 'Jinnah Park Lawn', 'Faisalabad', day(3, 6), 60, 10, U('photo-1544367567-0f2fcb009e0b')],
    ['Annual Charity Gala Dinner', 'A seated five-course dinner, live string quartet and charity auction. Black-tie optional; proceeds fund school scholarships.', 'Gala', 'Royal Banquet Hall', 'Lahore', day(28, 19), 150, 180, U('photo-1519167758481-83f550bb49b3')],
  ].forEach((e) => ins.run(...e));
}
if (require.main === module) console.log('Seed complete. Organizer: admin@events.com / Admin@123 | Guest: guest@events.com / Guest@123');
