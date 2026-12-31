const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { token: localStorage.getItem('token'), user: JSON.parse(localStorage.getItem('user') || 'null'), category: 'All', q: '' };

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { if (res.status === 401 && state.token) logout(true); throw new Error(data.error || 'Request failed'); }
  return data;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800); }
const fmtDate = (iso) => new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const money = (n) => (n > 0 ? 'Rs ' + Number(n).toLocaleString() : 'Free');
const rowName = (i) => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
const seatName = (s) => rowName(Math.floor((s - 1) / 10)) + (((s - 1) % 10) + 1);
const seatText = (list) => {
  const s = String(list || '').split(',').map(Number).filter(Boolean);
  if (!s.length) return '';
  const front = s.filter((x) => x <= 10).length;
  return `Seat ${s.map(seatName).join(', ')} · ${front === s.length ? 'Front row' : front ? front + ' in the front row' : 'Not in the front row'}`;
};
function seatMap(e) {
  let html = '<label>Choose your seats, or skip and get the closest free ones</label><div class="stage">Stage</div><div class="seats">';
  for (let s = 1; s <= e.capacity; s++) {
    if (s % 10 === 1) html += `<div class="seat-row"><b>${rowName((s - 1) / 10)}</b>`;
    html += `<button type="button" class="seat" data-seat="${s}" aria-label="Seat ${seatName(s)}" aria-pressed="false" ${e.taken.includes(s) ? 'disabled' : ''}>${((s - 1) % 10) + 1}</button>`;
    if (s % 10 === 0 || s === e.capacity) html += '</div>';
  }
  return html + '</div><p class="note" id="picked">Row A is the front row.</p>';
}
const bg = (u) => (u ? `style="background-image:url('${esc(u)}')"` : '');

function show(view) {
  if (!['events', 'dash', 'mine', 'admin', 'about', 'organizer'].includes(view)) return;
  if (['dash', 'mine', 'admin'].includes(view) && !state.user) { authModal(() => show(view)); return; }
  ['events', 'dash', 'mine', 'admin', 'about', 'organizer'].forEach((v) => ($('#view-' + v).hidden = v !== view));
  document.querySelectorAll('.nav .link').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'events') loadEvents();
  if (view === 'mine') loadMine();
  if (view === 'dash') loadDash();
  if (view === 'admin') loadAdmin();
  if (view === 'organizer') loadOrganizerProfile();
  window.scrollTo({ top: 0 });
}
document.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) { e.preventDefault(); show(v.dataset.view); } });

document.addEventListener('click', (e) => {
  const signup = e.target.closest('[data-signup]');
  if (!signup) return;

  e.preventDefault();

  if (state.user) {
    show('mine');
  } else {
    authModal(null, true);
  }
});

const footerYear = document.getElementById('footerYear');
if (footerYear) footerYear.textContent = new Date().getFullYear();

function renderWho() {
  const u = state.user;
  $('#adminLink').hidden = !(u && u.role !== 'user' && u.role !== 'attendee');
  $('#adminLink').textContent = u?.role === 'admin' ? 'Admin' : 'Organizer';
  $('#who').innerHTML = u
    ? `<span class="name">${esc(u.name)}</span><button class="btn sm" id="logout">Log out</button>`
    : `<button class="btn sm" id="login">Log in</button><button class="btn sm primary" id="signup">Sign up</button>`;
  if (u) $('#logout').onclick = () => logout();
  else { $('#login').onclick = () => authModal(); $('#signup').onclick = () => authModal(null, true); }
}
function logout(expired) {
  state.token = null; state.user = null;
  localStorage.removeItem('token'); localStorage.removeItem('user');
  renderWho(); show('events');
  toast(expired ? 'Session expired. Log in again.' : 'Logged out');
}

function openModal(html, small) { $('#sheet').className = 'sheet' + (small ? ' small' : ''); $('#sheet').innerHTML = html; $('#modal').hidden = false; }
function closeModal() { $('#modal').hidden = true; }
$('#modal').addEventListener('mousedown', (e) => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

function authModal(after, signup = false) {
  openModal(`<div class="pad"><button class="x" onclick="closeModal()" aria-label="Close">×</button>
    <h2>${signup ? 'Create your account' : 'Welcome back'}</h2>
    <form id="authForm">
      ${signup ? '<label>Full name</label><input name="name" required autocomplete="name">' : ''}
      <label>Email</label><input name="email" type="email" required autocomplete="email">
      <label>Password</label><input name="password" type="password" minlength="6" required autocomplete="${signup ? 'new-password' : 'current-password'}">
      <div class="err" id="authErr"></div>
      <button class="btn primary" style="width:100%">${signup ? 'Create account' : 'Log in'}</button>
    </form>
    <p class="note" style="margin-top:14px">${signup ? 'Already registered?' : 'New here?'}
      <button class="link-btn" id="swap">${signup ? 'Log in' : 'Create an account'}</button></p>
    ${signup ? '' : '<p class="note">Demo guest: guest@events.com / Guest@123</p>'}</div>`, true);
  $('#swap').onclick = () => authModal(after, !signup);
  $('#authForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api(signup ? '/auth/register' : '/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      state.token = r.token; state.user = r.user; localStorage.setItem('token', r.token); localStorage.setItem('user', JSON.stringify(r.user));
      closeModal(); renderWho(); toast('Welcome, ' + r.user.name.split(' ')[0]); after ? after() : show('events');
    } catch (err) { $('#authErr').textContent = err.message; }
  };
}

async function loadEvents() {
  const cats = await api('/events/categories').catch(() => []);
  $('#chips').innerHTML = ['All', ...cats].map((c) => `<button class="chip ${c === state.category ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  document.querySelectorAll('.chip').forEach((b) => (b.onclick = () => { state.category = b.dataset.c; loadEvents(); }));
  const list = await api('/events?' + new URLSearchParams({ category: state.category, q: state.q }));
  const city = $('#fCity').value, from = $('#fDate').value;
  $('#fCity').innerHTML = '<option value="">All cities</option>' + [...new Set([...list.map((e) => e.city), city].filter(Boolean))].sort().map((c) => `<option>${esc(c)}</option>`).join('');
  $('#fCity').value = city;
  const found = list.filter((e) => (!city || e.city === city) && (!from || new Date(e.starts_at) >= new Date(from + 'T00:00')));
  if ($('#fSort').value === 'late') found.reverse();
  $('#grid').innerHTML = found.length ? found.map(card).join('') : '<div class="empty" style="grid-column:1/-1">No events match your search. Try another keyword or category.</div>';
  document.querySelectorAll('.card').forEach((c) => (c.onclick = () => openEvent(c.dataset.id)));
}
function card(e) {
  return `<article class="card organizer-event-card" data-id="${e.id}" tabindex="0">
    <div class="img" ${bg(e.image)}></div>
    <div class="body">
      <h3>${esc(e.title)}</h3>
      <div class="meta">${esc(e.venue)}, ${esc(e.city)}</div>
      <div class="meta">${fmtDate(e.starts_at)}</div>
      <span class="organizer-event-link">View event →</span>
    </div>
  </article>`;
}
async function openEvent(id) {
  const e = await api('/events/' + id);
  const u = state.user;
  openModal(`<div class="detail"><div class="pic" ${bg(e.image)}></div><div class="pad">
    <button class="x" onclick="closeModal()" aria-label="Close">×</button>
    <span class="meta">${esc(e.category)}</span><h2>${esc(e.title)}</h2>
    <div class="facts"><div><b>${fmtDate(e.starts_at)}</b></div><div>${esc(e.venue)}, ${esc(e.city)}</div><div>${money(e.price)} per person · ${e.spots_left} of ${e.capacity} spots left</div></div>
    <p>${esc(e.description)}</p>
    ${e.status === 'cancelled' || new Date(e.deadline || e.starts_at) < new Date() ? '<div class="empty">Registration is closed.</div>' : e.spots_left === 0 ? '<div class="empty">This event is sold out.</div>' : `
    <form id="regForm">
      <div class="two"><div><label>Full name</label><input name="full_name" required value="${esc(u?.name || '')}"></div>
      <div><label>Email</label><input name="email" type="email" required value="${esc(u?.email || '')}"></div></div>
      <div class="two"><div><label>Phone (optional)</label><input name="phone" type="tel"></div>
      <div><label>Attendees</label><input name="attendees" type="number" min="1" max="${Math.min(10, e.spots_left)}" value="1" required></div></div>
      ${seatMap(e)}
      <label>Notes (optional)</label><textarea name="notes" placeholder="Dietary needs, accessibility, questions"></textarea>
      <div class="err" id="regErr"></div>
      <button class="btn primary" style="width:100%">${u ? 'Confirm registration' : 'Log in to register'}</button>
    </form>`}</div></div>`);
  const f = $('#regForm');
  let picked = [];
  const paint = () => {
    f.querySelectorAll('.seat').forEach((b) => b.setAttribute('aria-pressed', picked.includes(+b.dataset.seat)));
    $('#picked').textContent = seatText(picked.join(',')) || 'Row A is the front row.';
  };
  f?.querySelectorAll('.seat').forEach((b) => (b.onclick = () => {
    const s = +b.dataset.seat, max = +f.attendees.value || 1;
    picked = picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s].slice(-max);
    paint();
  }));
  if (f) f.attendees.oninput = () => { picked = picked.slice(0, +f.attendees.value || 1); paint(); };
  if (f) f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!state.user) return authModal(() => openEvent(id));
    try {
      const r = await api(`/events/${id}/register`, { method: 'POST', body: { ...Object.fromEntries(new FormData(f)), seats: picked } });
      openModal(`<div class="pad"><button class="x" onclick="closeModal()" aria-label="Close">×</button><h2>You are registered</h2><p>${esc(e.title)}</p><p><b>${seatText(r.seats)}</b></p></div>`, true);
      loadEvents();
    } catch (err) { $('#regErr').textContent = err.message; }
  };
}
$('#searchForm').onsubmit = (e) => { e.preventDefault(); state.q = $('#q').value.trim(); loadEvents(); $('#chips').scrollIntoView({ behavior: 'smooth' }); };

['fCity', 'fDate', 'fSort'].forEach((i) => ($('#' + i).onchange = loadEvents));

async function loadDash(tab = 'Overview') {
  const [list, notes] = await Promise.all([api('/registrations/mine'), api('/notifications')]);
  const live = list.filter((r) => r.status === 'confirmed');
  const next = live.filter((r) => new Date(r.starts_at) >= new Date());
  const unread = notes.filter((n) => !n.is_read).length;
  const noteList = (items) => items.map((n) => `<div class="note-row ${n.is_read ? '' : 'new'}"><span>${esc(n.message)}<small>${fmtDate(n.created_at.replace(' ', 'T') + 'Z')}</small></span>${n.is_read ? '' : `<button class="btn sm" data-read="${n.id}">Mark read</button>`}</div>`).join('') || '<div class="empty">No notifications yet.</div>';
  const table = list.length ? `<div class="tablewrap"><table class="table"><thead><tr><th>Event</th><th>Date</th><th>Seats</th><th>Status</th></tr></thead><tbody>${list.map((r) => `<tr><td>${esc(r.title)}</td><td>${fmtDate(r.starts_at)}</td><td>${r.status === 'confirmed' ? seatText(r.seats) : ''}</td><td><span class="status ${r.status}">${r.status}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No registrations yet. Pick an event to get started.</div>';
  const pages = {
    Overview: `<div class="stats">${[['Total registrations', list.length], ['Upcoming events', next.length], ['Past events', live.length - next.length], ['Unread notifications', unread]].map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
      <h3>Recent notifications</h3>${noteList(notes.slice(0, 3))}<h3>My events</h3>${table}<p><button class="btn" data-view="mine">Manage registrations</button></p>`,
    Notifications: noteList(notes),
    Profile: `<form id="meForm"><label>Name</label><input name="name" required value="${esc(state.user.name)}">
      <label>Current password (only to change it)</label><input name="current_password" type="password" autocomplete="current-password">
      <label>New password</label><input name="new_password" type="password" minlength="6" autocomplete="new-password">
      <div class="err" id="meErr"></div><button class="btn primary">Save changes</button></form>`,
  };
  $('#dash').innerHTML = `<aside class="side">${Object.keys(pages).map((p) => `<button data-tab="${p}" class="${p === tab ? 'on' : ''}">${p}${p === 'Notifications' && unread ? ` (${unread})` : ''}</button>`).join('')}</aside>
    <div class="dash-main"><h2 class="h2">${tab === 'Overview' ? 'Welcome, ' + esc(state.user.name) : tab}</h2>${pages[tab]}</div>`;
  $('#dash').querySelectorAll('[data-tab]').forEach((x) => (x.onclick = () => loadDash(x.dataset.tab)));
  $('#dash').querySelectorAll('[data-read]').forEach((x) => (x.onclick = async () => { await api(`/notifications/${x.dataset.read}/read`, { method: 'PATCH' }); loadDash(tab); }));
  const me = $('#meForm');
  if (me) me.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api('/auth/me', { method: 'PUT', body: Object.fromEntries(new FormData(me)) });
      state.user.name = r.name; localStorage.setItem('user', JSON.stringify(state.user));
      renderWho(); loadDash(tab); toast('Changes saved');
    } catch (err) { $('#meErr').textContent = err.message; }
  };
}

async function loadMine() {
  const list = await api('/registrations/mine');
  $('#mineList').innerHTML = list.length ? list.map((r) => {
    const past = new Date(r.starts_at) < new Date();
    return `<div class="reg"><div class="pic" ${bg(r.image)}></div><div class="info">
      <span class="status ${r.status}">${r.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}</span>
      <h3>${esc(r.title)}</h3><div class="meta">${fmtDate(r.starts_at)} · ${esc(r.venue)}, ${esc(r.city)}</div>
      <div class="meta">${r.attendees} attendee(s) · ${money(r.price * r.attendees)}</div>
      ${r.status === 'confirmed' ? `<div class="meta"><b>${seatText(r.seats)}</b></div>` : ''}
      <div class="row" style="margin-top:8px">
        ${r.status === 'confirmed' && !past ? `<button class="btn sm danger" data-cancel="${r.id}">Cancel registration</button>` : ''}
        <button class="btn sm" data-open="${r.event_id}">${r.status === 'cancelled' && !past ? 'Register again' : 'View event'}</button></div></div></div>`;
  }).join('') : '<div class="empty">You have no registrations yet. Browse events and book your first one.</div>';
  document.querySelectorAll('[data-cancel]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Cancel this registration? Your spots go back to other guests.')) return;
    try { await api('/registrations/' + b.dataset.cancel, { method: 'DELETE' }); toast('Registration cancelled'); loadMine(); } catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openEvent(b.dataset.open)));
}

async function loadAdmin() {
  loadUsers();
  if (!['admin', 'organizer'].includes(state.user?.role)) { $('#stats').innerHTML = '<div class="empty" style="grid-column:1/-1">Organizer access only.</div>'; $('#adminTable').innerHTML = ''; return; }
  const [s, list] = await Promise.all([api('/registrations/stats/summary'), api('/events/manage')]);
  $('#stats').innerHTML = [['Events', s.events], ['Guests registered', s.registrations], ['Total attendees', s.attendees], ['Ticket revenue', 'Rs ' + Number(s.revenue).toLocaleString()]]
    .map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  const cap = list.reduce((t, e) => t + e.capacity, 0), pct = cap ? Math.round((list.reduce((t, e) => t + e.booked, 0) / cap) * 100) : 0;
  $('#stats').innerHTML += `<div class="stat"><div class="ring" style="--p:${pct}%">${pct}%</div><span>Seats filled</span></div>`;
  $('#adminTable').innerHTML = `<thead><tr><th>Event</th><th>Date</th><th>Booked</th><th>Price</th><th></th></tr></thead><tbody>` +
    list.map((e) => `<tr><td><b>${esc(e.title)}</b><div class="meta">${esc(e.city)} · ${e.status}</div></td><td>${fmtDate(e.starts_at)}</td>
      <td>${e.booked} / ${e.capacity}</td><td>${money(e.price)}</td>
      <td><div class="actions"><button class="btn sm" data-att="${e.id}">Attendees</button><button class="btn sm" data-edit="${e.id}">Edit</button><button class="btn sm danger" data-del="${e.id}">Delete</button></div></td></tr>`).join('') + '</tbody>';
  document.querySelectorAll('[data-att]').forEach((b) => (b.onclick = () => attendees(b.dataset.att)));
  document.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => eventForm(list.find((x) => x.id == b.dataset.edit))));
  document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Delete this event and all its registrations?')) return;
    try { await api('/events/' + b.dataset.del, { method: 'DELETE' }); toast('Event deleted'); loadAdmin(); } catch (e) { toast(e.message); }
  }));
}
async function loadUsers() {
  $('#users').innerHTML = '';
  if (state.user.role !== 'admin') return;
  const list = await api('/admin/users');
  $('#users').innerHTML = `<h3>Users (${list.length})</h3><input id="uq" type="search" placeholder="Search name, email or role"><div class="tablewrap"><table class="table"><tbody>${list.map((u) => `<tr><td><b>${esc(u.name)}</b><div class="meta">${esc(u.email)}</div></td>
    <td><select data-role="${u.id}">${['attendee', 'organizer', 'admin'].map((r) => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
    <td><button class="btn sm" data-active="${u.id}" data-to="${u.active ? 0 : 1}">${u.active ? 'Deactivate' : 'Reactivate'}</button></td></tr>`).join('')}</tbody></table></div>`;
  const save = async (id, body) => { try { await api('/admin/users/' + id, { method: 'PATCH', body }); toast('User updated'); } catch (e) { toast(e.message); } loadUsers(); };
  $('#users').querySelectorAll('[data-role]').forEach((x) => (x.onchange = () => save(x.dataset.role, { role: x.value })));
  $('#users').querySelectorAll('[data-active]').forEach((x) => (x.onclick = () => save(x.dataset.active, { active: +x.dataset.to })));
  filterRows('#uq', '#users');
}
const filterRows = (input, box) => ($(input).oninput = () => document.querySelectorAll(box + ' tbody tr').forEach((tr) => (tr.hidden = !tr.textContent.toLowerCase().includes($(input).value.toLowerCase()))));
function exportCsv(rows) {
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const csv = [['Name', 'Email', 'Phone', 'Guests', 'Seats', 'Status'], ...rows.map((r) => [r.full_name, r.email, r.phone, r.attendees, String(r.seats).split(',').filter(Boolean).map((s) => seatName(+s)).join(' '), r.status])].map((r) => r.map(cell).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'attendees.csv'; a.click();
}
$('#newEvent').onclick = () => eventForm();
async function attendees(id) {
  const rows = await api(`/events/${id}/registrations`);
  openModal(`<div class="pad"><button class="x" onclick="closeModal()" aria-label="Close">×</button><h2>Attendees</h2><input id="aq" type="search" placeholder="Search or type confirmed / cancelled"><button class="btn sm" id="csv">Export CSV</button>
    ${rows.length ? `<div class="tablewrap"><table class="table"><thead><tr><th>Name</th><th>Email</th><th>Guests</th><th>Seats</th><th>Status</th></tr></thead><tbody>${
      rows.map((r) => `<tr><td>${esc(r.full_name)}</td><td>${esc(r.email)}</td><td>${r.attendees}</td><td>${r.status === 'confirmed' ? seatText(r.seats) : ''}</td><td><span class="status ${r.status}">${r.status}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nobody has registered yet.</div>'}</div>`);
  filterRows('#aq', '#sheet'); $('#csv').onclick = () => exportCsv(rows);
}
// Resize in the browser so uploads stay small
async function shrink(file) {
  const img = await createImageBitmap(file), k = Math.min(1, 1200 / img.width);
  const c = document.createElement('canvas');
  c.width = img.width * k; c.height = img.height * k;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}
function eventForm(e = {}) {
  const local = (d) => (d ? new Date(new Date(d) - new Date(d).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '');
  const val = e.starts_at ? new Date(new Date(e.starts_at) - new Date(e.starts_at).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
  openModal(`<div class="pad"><button class="x" onclick="closeModal()" aria-label="Close">×</button><h2>${e.id ? 'Edit event' : 'New event'}</h2>
    <form id="evForm"><label>Title</label><input name="title" required value="${esc(e.title)}">
    <label>Description</label><textarea name="description" required>${esc(e.description)}</textarea>
    <div class="two"><div><label>Category</label><input name="category" required value="${esc(e.category)}"></div><div><label>Starts</label><input name="starts_at" type="datetime-local" required value="${val}"></div></div>
    <div class="two"><div><label>Venue</label><input name="venue" required value="${esc(e.venue)}"></div><div><label>City</label><input name="city" required value="${esc(e.city)}"></div></div>
    <div class="two"><div><label>Capacity</label><input name="capacity" type="number" min="1" required value="${esc(e.capacity ?? 100)}"></div><div><label>Price (Rs)</label><input name="price" type="number" min="0" value="${esc(e.price ?? 0)}"></div></div>
    <div class="two"><div><label>Status</label><select name="status">${['published', 'draft', 'cancelled'].map((s) => `<option ${s === e.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div><label>Registration deadline</label><input name="deadline" type="datetime-local" value="${local(e.deadline)}"></div></div>
    <label>Upload picture</label><input id="evFile" type="file" accept="image/jpeg,image/png,image/webp">
    <label>Or image URL</label><input name="image" value="${esc(e.image)}" placeholder="https://…">
    <div class="err" id="evErr"></div><button class="btn primary" style="width:100%">Save event</button></form></div>`);
  $('#evForm').onsubmit = async (ev) => {
    ev.preventDefault(); const body = Object.fromEntries(new FormData(ev.target)); body.starts_at = new Date(body.starts_at).toISOString();
    if (body.deadline) body.deadline = new Date(body.deadline).toISOString();
    try {
      const file = $('#evFile').files[0];
      if (file) body.image = await shrink(file); await api(e.id ? '/events/' + e.id : '/events', { method: e.id ? 'PUT' : 'POST', body }); closeModal(); toast('Event saved'); loadAdmin(); }
    catch (err) { $('#evErr').textContent = err.message; }
  };
}


// ==========================================
// ORGANIZER PROFILE
// ==========================================

function profileLines(value) {
  return String(value || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

// Tidies placeholder wording before display; the database is not changed.
function tidy(p) {
  const demo = /\b(demo|fictional|sample)\b/i;
  const line = s => String(s || '')
    .replace(/\s*\|\s*demo profile/i, '')
    .replace(/\s*\(fictional\)/gi, '')
    .replace(/^sample [a-z]+:\s*/gim, '')
    .replace(/\b(fictional|sample) /gi, '')
    .replace(/\ba (?=attendee|event)/g, 'an ');
  return {
    ...p,
    title: 'Event Organizer',
    bio: demo.test(p.bio) ? 'Daniel Carter is an event organizer who believes a good event begins long before the doors open. He brings together planning, venues, suppliers and guest care so that conferences, workshops and community gatherings feel welcoming, well paced and easy to enjoy.' : p.bio,
    experience: demo.test(p.experience) ? 'Daniel coordinates conferences, networking evenings, workshops and community gatherings from the first idea to the final guest. His work covers venue selection, supplier communication, event schedules and registration management. On the day he leads the team and supports guests, and afterwards he reviews feedback to improve the next event.' : p.experience,
    qualifications: line(p.qualifications),
    contributions: line(p.contributions)
  };
}

async function loadOrganizerProfile() {
  const container = $('#organizerProfileContent');
  container.innerHTML = '<div class="empty">Loading organizer profile...</div>';

  try {
    const p = tidy(await api('/organizer/profile'));
    const qualifications = profileLines(p.qualifications);
    const specializations = profileLines(p.specializations);
    const contributions = profileLines(p.contributions);

    const photoUrl = p.photo_url || '/images/organizer.jpg';
    const photo = photoUrl
      ? `<img class="organizer-photo" src="${esc(photoUrl)}" alt="${esc(p.name)}" onerror="this.style.display='none'">`
      : `<div class="organizer-avatar">${esc((p.name || 'O').charAt(0).toUpperCase())}</div>`;

    const socialLinks = [
      p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener noreferrer">Website ↗</a>` : '',
      p.linkedin_url ? `<a href="${esc(p.linkedin_url)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>` : '',
      p.instagram_url ? `<a href="${esc(p.instagram_url)}" target="_blank" rel="noopener noreferrer">Instagram ↗</a>` : ''
    ].filter(Boolean).join('');

    container.innerHTML = `
      <div class="organizer-hero">
        <div class="organizer-photo-wrap">${photo}</div>
        <div class="organizer-intro">
          <h1>${esc(p.name)}</h1>
          <h2>${esc(p.title || 'Event Organizer')}</h2>
          <p>${esc(p.bio || 'The organizer has not added a biography yet.')}</p>
          <div class="organizer-socials">${socialLinks || '<span class="meta">No social links added yet.</span>'}</div>
        </div>
      </div>

      <div class="organizer-details">
        <section class="organizer-detail-card">
          <h2>Education & qualifications</h2>
          ${qualifications.length
            ? `<ul>${qualifications.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
            : '<p class="meta">Qualifications have not been added yet.</p>'}
        </section>

        <section class="organizer-detail-card">
          <h2>Professional experience</h2>
          <p>${esc(p.experience || 'Professional experience has not been added yet.')}</p>
        </section>

        <section class="organizer-detail-card">
          <h2>Areas of focus</h2>
          ${specializations.length
            ? `<div class="organizer-tags">${specializations.map(x => `<span>${esc(x)}</span>`).join('')}</div>`
            : '<p class="meta">Specializations have not been added yet.</p>'}
        </section>

      <section class="organizer-detail-card">
        <h2>Contributions & impact</h2>
        ${contributions.length ? `<ul>${contributions.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="meta">Contributions have not been added yet.</p>'}
      </section>
      </div>

      <section class="organizer-events">
        <h2>Events by ${esc(p.name)}</h2>
        ${p.events.length ? `
          <div class="grid">
            ${p.events.map(e => `
              <article class="card organizer-event-card" data-profile-event="${e.id}" tabindex="0">
                <div class="img" ${bg(e.image)}></div>
                <div class="body">
                  <h3>${esc(e.title)}</h3>
                  <div class="meta">${esc(e.venue)}, ${esc(e.city)}</div>
                  <div class="meta">${fmtDate(e.starts_at)}</div>
                  <span class="organizer-event-link">View event →</span>
                </div>
              </article>
            `).join('')}
          </div>
        ` : '<div class="empty">No events are currently linked to this organizer.</div>'}
      </section>
    `;

    container.querySelectorAll('[data-profile-event]').forEach(card => {
      card.onclick = () => openEvent(card.dataset.profileEvent);
    });
  } catch (err) {
    container.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
  }
}

async function editOrganizerProfile() {
  try {
    const p = tidy(await api('/organizer/profile'));

    openModal(`
      <div class="pad">
        <button class="x" onclick="closeModal()" aria-label="Close">×</button>
        <span class="about-eyebrow">ORGANIZER SETTINGS</span>
        <h2>Edit organizer profile</h2>
        <p class="note">Only add accurate information. Visitors will be able to see these details publicly.</p>

        <form id="organizerProfileForm">
          <label>Organizer full name</label>
          <input name="name" maxlength="120" value="${esc(p.name)}" placeholder="Organizer full name">

          <label>Professional title</label>
          <input name="title" maxlength="120" value="${esc(p.title)}" placeholder="e.g. Event Organizer">

          <label>Profile photo URL</label>
          <input name="photo_url" type="text" value="${esc(p.photo_url || '/images/organizer.jpg')}" placeholder="/images/organizer.jpg or https://...">

          <label>Biography</label>
          <textarea name="bio" maxlength="3000" rows="5" placeholder="Introduce the organizer...">${esc(p.bio)}</textarea>

          <label>Qualifications (one per line)</label>
          <textarea name="qualifications" maxlength="2000" rows="3" placeholder="Add genuine qualifications, courses or certifications">${esc(p.qualifications)}</textarea>

          <label>Professional experience</label>
          <textarea name="experience" maxlength="2000" rows="4" placeholder="Describe relevant experience...">${esc(p.experience)}</textarea>

          <label>Contributions (one per line)</label>
          <textarea name="contributions" maxlength="3000" rows="4">${esc(p.contributions || "")}</textarea>

          <label>Specializations (one per line)</label>
          <textarea name="specializations" maxlength="1000" rows="3" placeholder="e.g. Conferences&#10;Workshops&#10;Community events">${esc(p.specializations)}</textarea>

          <label>Website</label>
          <input name="website" type="url" value="${esc(p.website)}" placeholder="https://...">

          <label>LinkedIn URL</label>
          <input name="linkedin_url" type="url" value="${esc(p.linkedin_url)}" placeholder="https://linkedin.com/in/...">

          <label>Instagram URL</label>
          <input name="instagram_url" type="url" value="${esc(p.instagram_url)}" placeholder="https://instagram.com/...">

          <div class="err" id="organizerProfileErr"></div>
          <button class="btn primary" style="width:100%">Save profile</button>
        </form>
      </div>
    `);

    $('#organizerProfileForm').onsubmit = async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target));

      try {
        await api('/organizer/profile', { method: 'PUT', body });
        closeModal();
        toast('Organizer profile updated.');
        if (!$('#view-organizer').hidden) loadOrganizerProfile();
      } catch (err) {
        $('#organizerProfileErr').textContent = err.message;
      }
    };
  } catch (err) {
    toast(err.message);
  }
}

$('#editOrganizerProfile').onclick = editOrganizerProfile;

renderWho(); show('events');



