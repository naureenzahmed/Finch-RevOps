import { REPS, TODAY, fmtDate } from './data.js';
import { rng } from './rng.js';

// The company panel. It slides in from the right wherever a company name is clicked, in both
// Sales Operations and Revenue Operations. Use companyLink() to make a name clickable.
// Starting details are made up; edits and added activities are kept in this browser only.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const companyLink = (name, cls = '') => `<button type="button" class="co-link ${cls}" data-company="${esc(name)}" aria-haspopup="dialog">${esc(name)}</button>`;

/* ---------- Sample details ---------- */
const PLACES = [
  { place: 'California', territory: 'West', codes: ['323', '415'] },
  { place: 'Washington', territory: 'West', codes: ['206'] },
  { place: 'Oregon', territory: 'West', codes: ['503'] },
  { place: 'Colorado', territory: 'West', codes: ['303'] },
  { place: 'Illinois', territory: 'Midwest', codes: ['312'] },
  { place: 'Minnesota', territory: 'Midwest', codes: ['612'] },
  { place: 'Ohio', territory: 'Midwest', codes: ['614'] },
  { place: 'Texas', territory: 'South', codes: ['713', '512'] },
  { place: 'Florida', territory: 'South', codes: ['305'] },
  { place: 'Georgia', territory: 'South', codes: ['404'] },
  { place: 'Virginia', territory: 'South', codes: ['757'] },
  { place: 'New York', territory: 'Northeast', codes: ['718', '212'] },
  { place: 'Massachusetts', territory: 'Northeast', codes: ['617'] },
  { place: 'Canada', territory: 'International', codes: ['416'] },
];
const TERRITORIES = [...new Set(PLACES.map((p) => p.territory))];
const COMPETITORS = ['Competitor A', 'Competitor B', 'Competitor C', 'Competitor D'];

// who is the person at the company, lead the GTM lead.
const ACTIVITIES = {
  emailed: { label: 'Emailed', text: ({ who, lead }) => `${lead} emailed ${who || 'a contact'}.` },
  liked: { label: 'Liked a post on LinkedIn', text: ({ who }) => `${who || 'A contact'} liked one of our posts on LinkedIn.` },
  viewed: { label: 'Viewed our website', text: ({ name }) => `Someone at ${name} viewed our website.` },
  opened: { label: 'Opened an email', text: ({ who }) => `${who || 'A contact'} opened one of our emails.` },
  responded: { label: 'Responded to a LinkedIn message', text: ({ who }) => `${who || 'A contact'} responded to a LinkedIn message.` },
};

// Each app says what it already knows about a company: { owner, place, phone, people }.
let lookup = () => ({});
export function setCompanyLookup(fn) { lookup = fn; }

// The same company always gets the same details, and anything the app already shows wins.
function sample(name) {
  const r = rng(`company-${name}`);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const known = lookup(name) || {};
  const code = known.phone?.match(/\d{3}/)?.[0];
  const random = pick(PLACES);
  const place = PLACES.find((p) => p.place === known.place) || PLACES.find((p) => p.codes.includes(code)) || random;
  const phone = `(${pick(place.codes)}) 555-01${String(Math.floor(r() * 100)).padStart(2, '0')}`;
  const about = {
    competitor: pick(COMPETITORS),
    territory: place.territory,
    phone: known.phone || phone,
    place: known.place || place.place,
    lead: known.owner || pick(REPS),
  };
  const activities = Array.from({ length: 5 + Math.floor(r() * 5) }, (_, i) => {
    const d = new Date(TODAY);
    d.setDate(d.getDate() - Math.floor(r() * 180));
    const type = pick(Object.keys(ACTIVITIES));
    return { id: `s${i}`, type, date: iso(d), note: ACTIVITIES[type].text({ name, lead: about.lead, who: known.people?.length ? pick(known.people) : '' }) };
  });
  return { about, activities };
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const showDate = (s) => fmtDate(new Date(`${s}T12:00:00`));

/* ---------- What people have typed ---------- */
const KEY = 'finch-revops-companies';
function loadAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const saved = (name) => ({ about: {}, added: [], ...loadAll()[name] });
function save(name, data) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadAll(), [name]: data })); return true; } catch { return false; }
}

/* ---------- The panel ---------- */
let panel = null;
let current = null;
let closed = new Set(); // activities folded shut
const listed = () => [...saved(current.name).added, ...current.activities].sort((a, b) => b.date.localeCompare(a.date));

function panelHtml() {
  const about = { ...current.about, ...saved(current.name).about };
  const field = (key, label, attrs = '') => `
        <label class="ci-field"><span>${label}</span><input name="${key}" value="${esc(about[key])}" maxlength="80" autocomplete="off" ${attrs} /></label>`;
  const options = (id, list) => `<datalist id="${id}">${list.map((x) => `<option value="${x}"></option>`).join('')}</datalist>`;
  return `
    <header class="ci-head">
      <div><h2 id="ci-title">${esc(current.name)}</h2><p>Sample data. Your changes are saved in this browser.</p></div>
      <button class="ci-close" type="button" aria-label="Close">×</button>
    </header>

    <section class="ci-section" aria-labelledby="ci-about">
      <div class="ci-section-head"><h3 id="ci-about">About the Company</h3><span class="ci-status" aria-live="polite"></span></div>
      <form class="ci-about">
        ${field('competitor', 'Competitor tool they use', 'list="ci-competitors" placeholder="Add a tool"')}
        ${field('territory', 'Territory', 'list="ci-territories"')}
        ${field('phone', 'Phone number', 'type="tel"')}
        ${field('place', 'Country or state', 'list="ci-places"')}
        <label class="ci-field"><span>Assigned GTM lead</span>
          <select name="lead">${REPS.map((x) => `<option ${x === about.lead ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        ${options('ci-competitors', COMPETITORS)}${options('ci-territories', TERRITORIES)}${options('ci-places', PLACES.map((p) => p.place))}
      </form>
    </section>

    <section class="ci-section" aria-labelledby="ci-recent">
      <h3 id="ci-recent">Recent Activities</h3>
      <div class="ci-buttons">
        <button class="btn ci-main" type="button" data-ci="add" aria-expanded="false" aria-controls="ci-add">Add Activities</button>
        <button class="btn" type="button" data-ci="fold">Collapse All</button>
      </div>
      <form class="ci-add" id="ci-add" hidden>
        <label class="ci-field"><span>Activity</span>
          <select name="type">${Object.entries(ACTIVITIES).map(([k, a]) => `<option value="${k}">${a.label}</option>`).join('')}</select></label>
        <label class="ci-field"><span>Date</span><input name="date" type="date" required max="${iso(new Date())}" value="${iso(new Date())}" /></label>
        <label class="ci-field ci-wide"><span>Notes (optional)</span><textarea name="note" rows="2" maxlength="500"></textarea></label>
        <div class="ci-buttons ci-wide"><button class="btn ci-main" type="submit">Save</button><button class="btn" type="button" data-ci="cancel">Cancel</button></div>
      </form>
      <div class="ci-list"></div>
    </section>`;
}

function drawActivities() {
  panel.querySelector('.ci-list').innerHTML = listed().map((a) => `
    <details data-id="${a.id}" ${closed.has(a.id) ? '' : 'open'}>
      <summary><span class="ci-caret" aria-hidden="true">▶</span><b>${ACTIVITIES[a.type].label}</b><time datetime="${a.date}">${showDate(a.date)}</time></summary>
      <div class="ci-detail"><p>${esc(a.note) || 'No notes added.'}</p>${a.mine ? `<button type="button" class="ci-remove" data-remove="${a.id}">Remove</button>` : ''}</div>
    </details>`).join('');
  labelFold();
}

function labelFold() {
  panel.querySelector('[data-ci="fold"]').textContent = listed().some((a) => !closed.has(a.id)) ? 'Collapse All' : 'Expand All';
}

function status(ok) {
  panel.querySelector('.ci-status').textContent = ok ? 'Saved' : 'Not saved: browser storage is off';
}

function showAdd(open) {
  const form = panel.querySelector('.ci-add');
  form.hidden = !open;
  const btn = panel.querySelector('[data-ci="add"]');
  btn.setAttribute('aria-expanded', String(open));
  if (open) form.elements.type.focus();
  else { form.reset(); btn.focus(); }
}

function build() {
  panel = document.createElement('dialog');
  panel.className = 'ci-panel';
  panel.setAttribute('aria-labelledby', 'ci-title');
  document.body.appendChild(panel);

  // A press that starts on the backdrop closes it; dragging out of a field does not.
  panel.addEventListener('mousedown', (e) => { if (e.target === panel) panel.close(); });

  panel.addEventListener('click', (e) => {
    if (e.target.closest('.ci-close')) { panel.close(); return; }
    const act = e.target.closest('[data-ci]')?.dataset.ci;
    if (act === 'add') showAdd(panel.querySelector('.ci-add').hidden);
    if (act === 'cancel') showAdd(false);
    if (act === 'fold') {
      const ids = listed().map((a) => a.id);
      closed = ids.some((id) => !closed.has(id)) ? new Set(ids) : new Set();
      drawActivities();
    }
    const remove = e.target.closest('[data-remove]');
    if (remove) {
      const mine = saved(current.name);
      save(current.name, { ...mine, added: mine.added.filter((a) => a.id !== remove.dataset.remove) });
      drawActivities();
      panel.querySelector('[data-ci="add"]').focus();
    }
  });

  // "toggle" does not bubble, so it is caught on the way down.
  panel.addEventListener('toggle', (e) => {
    const id = e.target.dataset?.id;
    if (!id) return;
    if (e.target.open) closed.delete(id); else closed.add(id);
    labelFold();
  }, true);

  panel.addEventListener('input', (e) => {
    if (!e.target.closest('.ci-about')) return;
    const mine = saved(current.name);
    status(save(current.name, { ...mine, about: { ...mine.about, [e.target.name]: e.target.value } }));
  });

  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!e.target.matches('.ci-add')) return;
    const f = new FormData(e.target);
    const mine = saved(current.name);
    const ok = save(current.name, { ...mine, added: [...mine.added, { id: `m${Date.now()}`, type: f.get('type'), date: f.get('date'), note: f.get('note').trim(), mine: true }] });
    status(ok);
    if (!ok) return;
    showAdd(false);
    drawActivities();
  });
}

export function openCompany(name) {
  if (!panel) build();
  current = { name, ...sample(name) };
  closed = new Set();
  panel.innerHTML = panelHtml();
  drawActivities();
  panel.showModal();
  panel.scrollTop = 0;
  panel.querySelector('.ci-close').focus();
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-company]');
  if (link) openCompany(link.dataset.company);
});
window.addEventListener('hashchange', () => { if (panel?.open) panel.close(); });
