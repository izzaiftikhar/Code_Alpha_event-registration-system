// Adds 2 events per category without deleting anything. Safe to run twice.
try { require('dotenv').config(); } catch {}
const db = require('./db');

const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

// category, title, venue, city, date and time, seats, price (Rs), photo, description
const events = [
  ['Art', 'Brush & Canvas Evening', 'The Art Loft', 'Faisalabad', '2027-01-09 17:00', 30, 1500, '1513364776144-60967b0f800f', 'A guided painting session for all levels. Canvas and paints are included.'],
  ['Art', 'Colour Stories Open Studio', 'Canvas House', 'Islamabad', '2027-01-23 15:00', 50, 0, '1460661419201-fd4cecdf8a8b', 'Meet local artists, watch them work and try a technique yourself.'],
  ['Business', 'Founders Breakfast Meetup', 'The Hive', 'Lahore', '2027-01-07 09:00', 60, 2000, '1556761175-b413da4baf72', 'Early-stage founders share what worked, over breakfast and coffee.'],
  ['Business', 'Freelancing to Agency', 'Business Incubation Centre', 'Faisalabad', '2027-01-16 14:00', 80, 1000, '1542744173-8e7e53415bb0', 'Pricing, finding clients and building your first small team.'],
  ['Conference', 'AI & Data Conference', 'Expo Centre', 'Lahore', '2027-01-30 09:30', 300, 5000, '1505373877841-8d25f7d46678', 'Talks and demos on practical machine learning and data products.'],
  ['Conference', 'Women in Tech Forum', 'Serena Hall', 'Islamabad', '2027-02-06 10:00', 200, 2500, '1475721027785-f74eccf877e2', 'Keynotes, mentoring and networking for women building careers in tech.'],
  ['Food', 'Street Food Night Market', 'Liberty Grounds', 'Lahore', '2027-01-15 18:00', 500, 500, '1504674900247-0877df9cc836', 'Local vendors, live cooking and late-night desserts.'],
  ['Food', "Chef's Table Tasting", 'The Courtyard', 'Karachi', '2027-02-12 20:00', 24, 6500, '1414235077428-338989a2e8c0', 'A five-course seasonal menu with the chef explaining each dish.'],
  ['Gala', 'New Season Charity Gala', 'Pearl Ballroom', 'Karachi', '2027-01-29 19:00', 150, 8000, '1519671482749-fd09be7ccebf', 'Dinner and an auction raising funds for student scholarships.'],
  ['Gala', 'Winter Awards Night', 'Royal Marquee', 'Faisalabad', '2027-02-19 19:00', 250, 4000, '1511795409834-ef04bbd61622', 'An evening celebrating community achievers, with dinner and music.'],
  ['Music', 'Acoustic Rooftop Sessions', 'Skyline Terrace', 'Islamabad', '2027-01-08 19:30', 80, 1800, '1470229722913-7c0e2dbbafd3', 'Stripped-back sets from independent artists under the open sky.'],
  ['Music', 'Indie Sound Festival', 'Open Air Theatre', 'Lahore', '2027-02-13 17:00', 600, 3000, '1501281668745-f7f57925c3b4', 'Eight bands across one evening, with food stalls on site.'],
  ['Wellness', 'Mindful Weekend Retreat', 'Margalla Retreat', 'Islamabad', '2027-01-17 08:00', 35, 3500, '1506126613408-eca07ce68773', 'Meditation, light movement and quiet time in the hills.'],
  ['Wellness', 'Stretch & Reset Class', 'Green Studio', 'Faisalabad', '2027-01-24 07:30', 25, 800, '1545205597-3d9d02c29597', 'A gentle morning class to improve posture and relax.'],
  ['Workshop', 'Git & GitHub for Beginners', 'Innovation Hub', 'Faisalabad', '2027-01-10 11:00', 40, 1000, '1531482615713-2afd69097998', 'Commits, branches and pull requests, practised on your own laptop.'],
  ['Workshop', 'UI Design Sprint', 'Design District', 'Lahore', '2027-01-31 10:00', 35, 2500, '1517048676732-d65bc937f952', 'Go from a rough idea to a clickable prototype in one day.'],
];

async function loads(url) {
  try { return (await fetch(url, { method: 'HEAD' })).ok; } catch { return false; }
}

(async () => {
  const sample = db.prepare('SELECT * FROM events LIMIT 1').get();
  const sameCategory = db.prepare('SELECT image, organizer_id FROM events WHERE category = ? LIMIT 1');
  const exists = db.prepare('SELECT 1 FROM events WHERE title = ?');
  const insert = db.prepare(`INSERT INTO events
    (title, description, category, venue, city, starts_at, capacity, price, image, organizer_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const useT = !sample || String(sample.starts_at).includes('T');

  let added = 0;
  for (const [category, title, venue, city, when, seats, price, photo, description] of events) {
    if (exists.get(title)) continue;
    const old = sameCategory.get(category) || sample || {};
    const image = (await loads(img(photo))) ? img(photo) : old.image ?? null;
    insert.run(title, description, category, venue, city, useT ? when.replace(' ', 'T') : when,
      seats, price, image, old.organizer_id ?? null);
    added++;
  }

  // The original prices were very low for rupees (Rs 35), so scale them up once.
  const fixed = added ? db.prepare('UPDATE events SET price = price * 100 WHERE price IN (45,120,35,20,15,10,180)').run() : { changes: 0 };
  console.log(`Added ${added} events, updated ${fixed.changes} old prices.`);
})();