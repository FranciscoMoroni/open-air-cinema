let selectedSeats = new Set();
let takenSeats = new Set();
let eventData = null;
let lastRegistration = null;

const errorBox = document.getElementById('form-error');
const seatGrid = document.getElementById('seat-grid');
const seatLabel = document.getElementById('seat-label');
const bookingBox = document.getElementById('booking-box');
const doneBox = document.getElementById('done-box');

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.style.display = 'block';
}

function clearError() {
  errorBox.style.display = 'none';
}

function updateSeatLabel() {
  const list = [...selectedSeats].sort();
  seatLabel.textContent = list.length ? `${list.join(', ')} (${list.length})` : 'None';
}

function renderSeats() {
  seatGrid.innerHTML = '';

  for (const row of eventData.rows) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'seat-row';

    const label = document.createElement('span');
    label.className = 'row-label';
    label.textContent = row;
    rowDiv.appendChild(label);

    for (let i = 1; i <= eventData.seatsPerRow; i++) {
      const code = `${row}${i}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seat';
      btn.textContent = i;

      if (takenSeats.has(code)) {
        btn.classList.add('taken');
        btn.disabled = true;
      } else if (selectedSeats.has(code)) {
        btn.classList.add('selected');
      }

      btn.addEventListener('click', () => {
        clearError();
        if (selectedSeats.has(code)) {
          selectedSeats.delete(code);
        } else {
          if (selectedSeats.size >= 6) {
            return showError('Maximum 6 seats per booking.');
          }
          selectedSeats.add(code);
        }
        updateSeatLabel();
        renderSeats();
      });

      rowDiv.appendChild(btn);
    }

    seatGrid.appendChild(rowDiv);
  }
}

async function loadEvent() {
  const res = await fetch('/api/event');
  const data = await res.json();
  eventData = data.event;
  takenSeats = new Set(data.takenSeats);

  document.getElementById('event-title').textContent = eventData.title;
  document.getElementById('event-description').textContent = eventData.description;
  document.getElementById('event-date').textContent = eventData.date;

  const locationEl = document.getElementById('event-location');
  locationEl.textContent = eventData.location;
  locationEl.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(eventData.location)}`;

  const totalSeats = eventData.rows.length * eventData.seatsPerRow;
  const available = totalSeats - takenSeats.size;
  const badge = document.getElementById('availability-badge');
  if (badge) {
    badge.textContent = `${available} / ${totalSeats} seats available`;
    badge.style.color = available <= 5 ? '#c0392b' : 'var(--gold)';
  }

  renderSeats();
}

document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();

  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const seats = [...selectedSeats].sort();

  if (name.length < 2) return showError('Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError('Please enter a valid email.');
  if (seats.length === 0) return showError('Please pick at least one seat on the map.');

  const res = await fetch('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, seats })
  });

  const data = await res.json();
  if (!res.ok) return showError(data.error || 'Could not register.');

  const reg = data.registration;
  lastRegistration = reg;

  document.getElementById('ticket-info').innerHTML = `
    <div><strong>Ticket #:</strong> ${reg.id}</div>
    <div><strong>Name:</strong> ${reg.name}</div>
    <div><strong>Email:</strong> ${reg.email}</div>
    <div><strong>Seats (${reg.seats.length}):</strong> ${reg.seats.join(', ')}</div>
    <div><strong>Date:</strong> ${eventData.date}</div>
    <div><strong>Location:</strong> ${eventData.location}</div>
  `;

  bookingBox.classList.add('hidden');
  doneBox.classList.remove('hidden');
});

document.getElementById('calendar-btn').addEventListener('click', () => {
  if (!eventData || !lastRegistration) return;

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Campus Cinema//Open-Air Cinema Night//EN',
    'BEGIN:VEVENT',
    `UID:ticket-${lastRegistration.id}@open-air-cinema`,
    'DTSTART:20270522T200000Z',
    'DTEND:20270522T223000Z',
    `SUMMARY:${eventData.title}`,
    `DESCRIPTION:Ticket #${lastRegistration.id} | Seats: ${lastRegistration.seats.join(', ')} | Guest: ${lastRegistration.name}`,
    `LOCATION:${eventData.location}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ];

  const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'open-air-cinema.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

document.getElementById('again-btn').addEventListener('click', async () => {
  document.getElementById('register-form').reset();
  selectedSeats.clear();
  updateSeatLabel();
  doneBox.classList.add('hidden');
  bookingBox.classList.remove('hidden');
  await loadEvent();
});

function startCountdown() {
  const el = document.getElementById('countdown');
  if (!el) return;

  const eventTime = new Date('2027-05-22T21:00:00').getTime();

  function update() {
    const diff = eventTime - Date.now();
    if (diff <= 0) {
      el.textContent = 'Event is live!';
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    el.textContent = `Starts in: ${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }

  update();
  setInterval(update, 1000);
}

loadEvent();
startCountdown();
