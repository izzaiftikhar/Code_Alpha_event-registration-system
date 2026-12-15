# Gather — Event Registration System (Task 2)

Express.js REST API + SQLite database (`better-sqlite3`) with a responsive frontend.

## Run it
```bash
npm install
npm start            # http://localhost:3000  (database is created and seeded automatically)
```
Demo logins: organizer `admin@events.com / Admin@123` · guest `guest@events.com / Guest@123`

## Task requirements -> where they live
| Requirement | Where |
|---|---|
| Express backend, routes & logic | `server.js`, `src/routes/*` |
| Models for events and registrations | `src/db.js` (users, events, registrations) |
| View events, details, submit registration | `GET /api/events`, `GET /api/events/:id`, `POST /api/events/:id/register` |
| Link registrations to users + events; view/cancel | `GET /api/registrations/mine`, `DELETE /api/registrations/:id` |
| Optional: auth + organizer panel | JWT login/signup, `admin` role, "Organizer" tab in the UI |

## API
| Method | Endpoint | Auth |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | none |
| GET | `/api/auth/me` | user |
| GET | `/api/events?q=&category=&upcoming=1`, `/api/events/categories`, `/api/events/:id` | none |
| POST | `/api/events/:id/register` | user |
| GET | `/api/registrations/mine` | user |
| DELETE | `/api/registrations/:id` | owner or organizer |
| POST / PUT / DELETE | `/api/events`, `/api/events/:id` | organizer |
| GET | `/api/events/:id/registrations`, `/api/registrations/stats/summary` | organizer |

Rules enforced: capacity checked inside a transaction (no overbooking), one active registration per user per event, cancelling frees seats, past events can't be booked or cancelled, re-registering after a cancel is allowed.

## Using PostgreSQL instead
All SQL lives in `src/db.js` and `src/routes/*`. Swap `better-sqlite3` for `pg`, change `?` placeholders to `$1, $2...` and `datetime('now')` defaults to `now()`.

## Config
Copy `.env.example` and set `JWT_SECRET` in production. Event images load from Unsplash (internet required).
