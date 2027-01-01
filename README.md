# Open-Air Cinema Night — Event Registration Web App

A full-stack web application for registering participants for a single outdoor cinema event (**Open-Air Cinema Night** at Parque Eduardo VII, Lisbon), complete with an interactive seat map, ticket generation, duplicate-email prevention, and a password-protected organizer dashboard.

## Group Members
- **Francisco Moroni** — Student No. `30014347`
- **Nuno Monteiro** — Student No. `30014322`

## Submitted Version
- **Commit / Release Tag:** `<COMMIT_HASH_OR_TAG>` (update before final submission)
- **Project Report (PDF):** [`docs/report.pdf`](docs/report.pdf)

---

## Features

### Public (Visitors)
- **Event Page:** Displays event title, description, date (`May 22, 2027 · 21:00`), location (`Parque Eduardo VII, Lisboa`), live countdown timer, Google Maps link/embed, and FAQ section.
- **Interactive Seat Map:** 5 rows (A–E) × 8 seats (40 total). Shows real-time seat availability (`Free`, `Selected`, `Taken`) and allows booking 1–6 seats per registration.
- **Registration Form & Validation:** Collects participant name, email, and seat(s) with both client-side and server-side validation.
- **Duplicate Email Prevention:** Enforced at both application level and SQLite level (`UNIQUE` constraint on `email`). Different participants are allowed to share the same name as long as emails differ.
- **Confirmation Ticket:** Generates a ticket with a unique ID, participant details, selected seats, **Add to Calendar (.ics)** export, and **Print / Save PDF** support.

### Organizer (Protected)
- **Secure Login:** Password-protected login (`/login.html`) using `bcrypt` hashing and `express-session` HTTP-only cookies. Organizer routes and `/api/registrations` return `401 Unauthorized` without authentication.
- **Dashboard & Statistics (`/organizer.html`):** Displays total registrations, seats booked, occupancy percentage with progress bar, and full table of registrations (`ID`, `Name`, `Email`, `Seat(s)`, `Time (UTC)`).
- **Optional Improvements:** Live search/filter by name, email, or seat, **Export CSV**, and **Delete registration** (which frees the booked seats).

---

## Tech Stack
- **Frontend:** HTML5, CSS3, JavaScript
- **Backend:** Node.js, Express
- **Database:** SQLite (`better-sqlite3`)
- **Security / Auth:** `bcrypt`, `express-session`, `dotenv`

---

## Project Structure

```text
open-air-cinema/
├── docs/
│   ├── report.pdf          # Final project report (3–5 pages)
│   └── screenshots/        # Application screenshots used in the report
├── public/
│   ├── index.html          # Event page, seat map, registration form, map & FAQ
│   ├── login.html          # Organizer login page
│   ├── organizer.html      # Protected organizer dashboard
│   ├── app.js              # Client-side logic for registration & ticket
│   └── style.css           # CSS
├── src/
│   └── server.js           # Express server, API routes, auth & SQLite setup
├── .env.example            # Example environment variables (placeholders only)
├── .gitignore              # Excludes node_modules/, .env, and *.db
├── package.json            # Dependencies and start script
└── README.md
```

---

## Installation & Setup

### 1. Clone the repository
```bash
git clone [https://github.com/FranciscoMoroni/open-air-cinema.git](https://github.com/FranciscoMoroni/open-air-cinema.git)
cd open-air-cinema
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables (optional)
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```
Example `.env` variables:
```env
PORT=3000
ADMIN_USER=admin
ADMIN_PASS=your_password_here
SESSION_SECRET=your_random_session_secret_here
```
*(If no `.env` file is provided, the server falls back to the default local test account below.)*

### 4. Start the application
```bash
npm start
```
Open your browser at: **`http://localhost:3000`**

> **Database Setup:** No manual SQL setup is required. When the server starts, `src/server.js` automatically creates `cinema.db` and the `registrations` table if they do not exist.

---

## Test Organizer Account
To access the organizer panel (`http://localhost:3000/login.html`):
- **Username:** `admin`
- **Password:** `cinema2026`

*(If you set custom values in `.env`, use those instead.)*

---

## Main API Endpoints

| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/event` | Public | Returns event details and currently taken seats |
| `POST` | `/api/register` | Public | Validates input, blocks duplicate emails/seats, saves registration |
| `GET` | `/api/ticket` | Public | Looks up an existing ticket by `id` and `email` |
| `POST` | `/api/login` | Public | Authenticates organizer using `bcrypt` and creates session |
| `POST` | `/api/logout` | Public | Destroys organizer session |
| `GET` | `/api/registrations` | Organizer | Returns all saved registrations |
| `DELETE` | `/api/registrations/:id` | Organizer | Deletes a registration and frees its seat(s) |
