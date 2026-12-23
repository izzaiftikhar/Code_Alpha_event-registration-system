<p align="center">
  <img src="public/images/logo-mark.png" alt="Gather logo" width="90">
</p>

<h1 align="center">Gather</h1>

<p align="center">An event registration system where people discover events, book their places and manage their registrations.</p>

Built as Task 2 of the CodeAlpha Backend Development Internship with **Express.js**, **SQLite** and plain **HTML, CSS and JavaScript**.

## Features

**For visitors and members**
- Browse events, search them and filter by category
- View event details and remaining seats
- Sign up, log in and register 1 to 10 attendees
- View and cancel your own registrations
- Read the organizer's profile

**For organizers**
- Create, edit and delete events
- View the attendees of each event
- Edit the organizer profile

**Interface**
- Animated logo intro
- Responsive layout with a full-screen menu and swipeable categories on phones

## Tech stack

| Layer | Tools |
|---|---|
| Server | Node.js, Express |
| Database | SQLite (`better-sqlite3`) |
| Authentication | JSON Web Tokens, `bcryptjs` |
| Frontend | HTML, CSS, JavaScript |

## Getting started

You need **Node.js 22**.

```bash
git clone https://github.com/izzaiftikhar/Code_Alpha_event-registration-system.git
cd Code_Alpha_event-registration-system
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). The database is created and filled with sample events on the first run.

Sample accounts for local testing are defined in `src/seed.js`. Change them before putting the site online.

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Server port | `3000` |
| `JWT_SECRET` | Signs login tokens. Always set your own when deploying. | a development value |
| `DB_FILE` | Location of the SQLite file | `data.db` in the project root |

To use a `.env` file locally, copy `.env.example` to `.env`, edit it and run:

```bash
node --env-file=.env server.js
```

## Project structure

```text
server.js              App entry point
update-profile.js      Fills in the organizer profile
src/
  db.js                Database tables
  auth.js              Token and role checks
  seed.js              Sample accounts and events
  add-events.js        Additional events
  routes/              API routes
public/                Frontend (pages, styles, scripts, images)
```

## API

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Public |
| GET | `/api/auth/me` | Logged in |
| GET | `/api/events` (`?q=`, `category=`, `upcoming=1`) | Public |
| GET | `/api/events/categories`, `/api/events/:id` | Public |
| POST | `/api/events/:id/register` | Logged in |
| GET | `/api/registrations/mine` | Logged in |
| DELETE | `/api/registrations/:id` | Owner or organizer |
| POST | `/api/events` | Organizer |
| PUT, DELETE | `/api/events/:id` | Organizer |
| GET | `/api/events/:id/registrations` | Organizer |
| GET | `/api/registrations/stats/summary` | Organizer |
| GET | `/api/organizer/profile` | Public |
| PUT | `/api/organizer/profile` | Organizer who owns the profile |

## Booking rules

- Capacity is checked inside a database transaction, which prevents overbooking.
- Each user can hold one active registration per event.
- Cancelling frees the seats, and you can register again later.
- Past events cannot be booked or cancelled.

## Deploying on Vercel

1. Set the Node.js version to **22.x**.
2. Add `JWT_SECRET` and set `DB_FILE` to `/tmp/data.db`.
3. Deploy.

> **Note:** `/tmp` is temporary, so accounts and registrations can be lost at any time. This setup suits a preview only. Use a hosted database such as PostgreSQL to keep data.

## Credits

Event photos are loaded from [Unsplash](https://unsplash.com), so an internet connection is needed to see them.

## Author

**Izza Iftikhar** · [GitHub](https://github.com/izzaiftikhar) · [LinkedIn](https://linkedin.com/in/izza-iftikhar-a7400a373)

[![Architecture diagram of izzaiftikhar/code_alpha_event-registration-system](https://gitdiagram.com/izzaiftikhar/code_alpha_event-registration-system/diagram.png)](https://gitdiagram.com/izzaiftikhar/code_alpha_event-registration-system?utm_source=readme&utm_medium=picture)
