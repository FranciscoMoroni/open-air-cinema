require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;


const db = new Database(path.join(__dirname, '..', 'cinema.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    seat TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);


const event = {
  title: 'Open-Air Cinema Night',
  description: 'A classic movie screening under the stars. Bring a blanket and enjoy the show!',
  date: 'May 22, 2027 · 21:00',
  location: 'Parque Eduardo VII, Lisboa',
  rows: ['A', 'B', 'C', 'D', 'E'],
  seatsPerRow: 8
};


const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS_HASH = bcrypt.hashSync(process.env.ADMIN_PASS || 'cinema2026', 10);


app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'vintage-cinema-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 2 } // 2 hours
  })
);
app.use(express.static(path.join(__dirname, '..', 'public')));


function requireAuth(req, res, next) {
  if (!req.session || !req.session.isAdmin) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}


app.get('/api/event', (req, res) => {
  const rows = db.prepare('SELECT seat FROM registrations').all();
  const takenSeats = [];
  for (const r of rows) {
    const seats = r.seat.split(',').map((s) => s.trim()).filter(Boolean);
    takenSeats.push(...seats);
  }
  res.json({ event, takenSeats });
});


app.post('/api/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const rawSeats = Array.isArray(req.body.seats) ? req.body.seats : [];
  const seats = [...new Set(rawSeats.map((s) => String(s).trim().toUpperCase()))].sort();

  if (name.length < 2) {
    return res.status(400).json({ error: 'Please enter a valid name.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email.' });
  }
  if (seats.length === 0 || seats.length > 6) {
    return res.status(400).json({ error: 'Please select between 1 and 6 seats.' });
  }

  
  const duplicateEmail = db.prepare('SELECT id FROM registrations WHERE email = ?').get(email);
  if (duplicateEmail) {
    return res.status(409).json({ error: 'This email is already registered.' });
  }

  
  const validSeats = new Set();
  for (const row of event.rows) {
    for (let i = 1; i <= event.seatsPerRow; i++) {
      validSeats.add(`${row}${i}`);
    }
  }
  for (const s of seats) {
    if (!validSeats.has(s)) {
      return res.status(400).json({ error: `Invalid seat: ${s}` });
    }
  }

 
  const existingRows = db.prepare('SELECT seat FROM registrations').all();
  const taken = new Set();
  for (const r of existingRows) {
    r.seat.split(',').forEach((s) => taken.add(s.trim()));
  }
  for (const s of seats) {
    if (taken.has(s)) {
      return res.status(409).json({ error: `Seat ${s} is already taken.` });
    }
  }

  try {
    const stmt = db.prepare('INSERT INTO registrations (name, email, seat) VALUES (?, ?, ?)');
    const info = stmt.run(name, email, seats.join(', '));

    res.status(201).json({
      registration: {
        id: info.lastInsertRowid,
        name,
        email,
        seats
      }
    });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'This email is already registered.' });
    }
    res.status(500).json({ error: 'Database error. Please try again.' });
  }
});


app.get('/api/ticket', (req, res) => {
  const id = Number(req.query.id);
  const email = String(req.query.email || '').trim().toLowerCase();

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Please enter a valid ticket number.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email.' });
  }

  const row = db
    .prepare('SELECT id, name, email, seat, created_at FROM registrations WHERE id = ? AND email = ?')
    .get(id, email);

  if (!row) {
    return res.status(404).json({ error: 'No ticket found with that number and email.' });
  }

  res.json({
    registration: {
      id: row.id,
      name: row.name,
      email: row.email,
      seats: row.seat.split(',').map((s) => s.trim()).filter(Boolean)
    }
  });
});


app.post('/api/login', async (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  const match = username === ADMIN_USER && (await bcrypt.compare(password, ADMIN_PASS_HASH));
  if (!match) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  req.session.isAdmin = true;
  res.json({ ok: true });
});


app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});


app.get('/api/registrations', requireAuth, (req, res) => {
  const registrations = db
    .prepare('SELECT id, name, email, seat, created_at FROM registrations ORDER BY id DESC')
    .all();
  res.json({ registrations });
});


app.delete('/api/registrations/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid registration ID.' });
  }

  const result = db.prepare('DELETE FROM registrations WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Registration not found.' });
  }

  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
