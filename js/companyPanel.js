import { REPS, TODAY, fmtDate } from './data.js';
import { rng } from './rng.js';
import { FIRST_NAMES, INITIALS } from './names.js';
import { isShared, openStore } from './companyStore.js';
import { enrichSection, bindEnrichSection } from './enrichDialog.js';

// The company panel. It slides in from the right wherever a company name is clicked, in both
// Sales Operations and Revenue Operations. Use companyLink() to make a name clickable.
// A table row with data-firm="name" opens it from anywhere on the row, at Clay Enrichment.
// A button with data-company and data-glow="cases" opens it at the customer's cases, with that section glowing.
// Starting details are made up. Edits and added activities go to companyStore.js.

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
  { place: 'Pennsylvania', territory: 'Northeast', codes: ['215'] },
];
const TERRITORIES = [...new Set(PLACES.map((p) => p.territory))];
const COMPETITORS = ['Competitor A', 'Competitor B', 'Competitor C', 'Competitor D'];

// Every firm has the first five roles and a few of the rest, listed most senior first.
const ROLES = ['Managing Partner', 'Lead Trial Attorney', 'Personal Injury Attorney', 'Senior Paralegal', 'Legal Assistant'];
const MORE_ROLES = ['Founding Partner', 'Head of Litigation', 'Associate Attorney', 'Law Firm Administrator', 'Intake Specialist', 'Office Manager'];
const SENIORITY = ['Founding Partner', 'Managing Partner', 'Head of Litigation', 'Lead Trial Attorney', 'Personal Injury Attorney', 'Associate Attorney', 'Law Firm Administrator', 'Office Manager', 'Senior Paralegal', 'Intake Specialist', 'Legal Assistant'];

// Made-up people with only a last initial. Addresses end in .example, which never belongs to anyone.
const domain = (name) => `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}.example`;
function sampleContacts(name) {
  const r = rng(`contacts-${name}`);
  const take = (list) => list.splice(Math.floor(r() * list.length), 1)[0];
  const names = [...FIRST_NAMES], more = [...MORE_ROLES];
  const roles = [...ROLES, ...Array.from({ length: 1 + Math.floor(r() * 3) }, () => take(more))];
  return roles.sort((a, b) => SENIORITY.indexOf(a) - SENIORITY.indexOf(b)).map((role) => {
    const first = take(names);
    const initial = INITIALS[Math.floor(r() * INITIALS.length)];
    return { name: `${first} ${initial}.`, role, email: `${first}.${initial}@${domain(name)}`.toLowerCase() };
  });
}

// who is the person at the company, lead the GTM lead.
const ACTIVITIES = {
  emailed: { label: 'Emailed', text: ({ who, lead }) => `${lead} sent ${who} an email.` },
  liked: { label: 'Liked a post on LinkedIn', text: ({ who }) => `${who} liked one of our posts on LinkedIn.` },
  viewed: { label: 'Viewed our website', text: ({ name }) => `Someone at ${name} viewed our website.` },
  opened: { label: 'Opened an email', text: ({ who }) => `${who} opened one of our emails.` },
  responded: { label: 'Responded to a LinkedIn message', text: ({ who }) => `${who} responded to a LinkedIn message.` },
};

// Each app says what it already knows about a company: { owner, place, phone, notStarted, real, cases, account }.
// account is the one in data.js, for the law firms that can be enriched with Clay.
// cases is a function giving { list, types }: a customer's cases, and the types of case that bring in the
// most first. Other companies have none.
// A company nobody has started on has no sample activities, only what people add.
// A real company has no sample details at all.
let lookup = () => ({});
export function setCompanyLookup(fn) { lookup = fn; }

// The same company always gets the same details, and anything the app already shows wins.
export function companySample(name) {
  const r = rng(`company-${name}`);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const known = lookup(name) || {};
  if (known.real) {
    const territory = PLACES.find((p) => p.place === known.place)?.territory || '';
    return { real: true, about: { competitor: '', territory, phone: '', email: '', place: known.place, lead: '' }, contacts: [], activities: [] };
  }
  const code = known.phone?.match(/\d{3}/)?.[0];
  const random = pick(PLACES);
  const place = PLACES.find((p) => p.place === known.place) || PLACES.find((p) => p.codes.includes(code)) || random;
  const phone = `(${pick(place.codes)}) 555-01${String(Math.floor(r() * 100)).padStart(2, '0')}`;
  const about = {
    competitor: pick(COMPETITORS),
    territory: place.territory,
    phone: known.phone || phone,
    email: `info@${domain(name)}`,
    place: known.place || place.place,
    lead: known.owner || pick(REPS),
  };
  const contacts = sampleContacts(name);
  const activities = Array.from({ length: known.notStarted ? 0 : 5 + Math.floor(r() * 5) }, (_, i) => {
    const d = new Date(TODAY);
    d.setDate(d.getDate() - Math.floor(r() * 180));
    const type = pick(Object.keys(ACTIVITIES));
    return { id: `s${i}`, type, date: iso(d), note: ACTIVITIES[type].text({ name, lead: about.lead, who: pick(contacts).name }) };
  });
  return { about, contacts, activities };
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const showDate = (s) => fmtDate(new Date(`${s}T12:00:00`));

/* ---------- A customer's cases ---------- */
const TOP_TYPES = 5;
const money = (v) => (v >= 999500 ? `$${(v / 1e6).toFixed(2)}M` : v >= 9950 ? `$${Math.round(v / 1000)}k` : `$${Math.round(v).toLocaleString('en-US')}`);

function casesHtml(known) {
  if (!known?.list.length) return '';
  const { list: cases, types } = known;
  const fee = money(cases[0].revenue);
  const total = cases.reduce((s, c) => s + c.revenue, 0);
  const top = types.slice(0, TOP_TYPES);
  return `
    <section class="ci-section" data-part="cases" aria-labelledby="ci-cases">
      <h3 id="ci-cases">Case Types Driving the Most Revenue</h3>
      <p class="ci-cases-sub">Every case costs the same ${fee}, so the types with the most cases bring in the most. The top ${top.length} bring in ${Math.round((top.reduce((s, t) => s + t.revenue, 0) / total) * 100)}% of the ${money(total)} expected from this client’s cases this year.</p>
      <ol class="ci-top">
        ${top.map((t) => `
        <li>
          <div><b>${esc(t.type)}</b><span>${money(t.revenue)}</span></div>
          <small>${t.count.toLocaleString('en-US')} cases · ${money(t.value)} average case value</small>
          <i aria-hidden="true"><i style="width:${((t.revenue / top[0].revenue) * 100).toFixed(1)}%"></i></i>
        </li>`).join('')}
      </ol>
      <details class="ci-all">
        <summary><span class="ci-caret" aria-hidden="true">▶</span>All Cases<span class="ci-count">${cases.length.toLocaleString('en-US')}</span></summary>
        <div class="ci-all-scroll" tabindex="0" role="region" aria-label="All cases">
          <table>
            <thead><tr><th scope="col">Case</th><th scope="col">Stage</th><th scope="col" class="r">Case value</th><th scope="col" class="r">Our fee</th></tr></thead>
            <tbody>${cases.map((c) => `
              <tr><td><b>${esc(c.type)}</b><small>${esc(c.id)}</small></td><td>${esc(c.stage)}</td><td class="r">${money(c.value)}</td><td class="r">${money(c.revenue)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </details>
    </section>`;
}

/* ---------- The panel ---------- */
let panel = null;
let current = null;
let store = null;
let data = null; // { about, added, state, names }: what people have typed, shared with the team when published
let closed = new Set(); // activities folded shut
let editing = null; // the id of the activity being edited
let unsaved = {}; // details typed but not stored yet
let pause;

const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const listed = () => [...data.added.filter((a) => ACTIVITIES[a.type] && isDate(a.date)).map((a) => ({ ...a, mine: true })), ...current.activities]
  .sort((a, b) => b.date.localeCompare(a.date));
const INTRO = {
  loading: 'Sample data. Loading your team’s changes…',
  ready: isShared ? 'Sample data. Changes here are shared with your team.' : 'Sample data. Changes are saved in this browser only.',
  readonly: 'Sample data. You can see your team’s changes but not make any.',
  offline: 'Sample data. Your team’s changes can’t be reached right now, so nothing can be saved.',
};

function panelHtml() {
  const about = current.about;
  const field = (key, label, attrs = '') => `
        <label class="ci-field"><span>${label}</span><input name="${key}" value="${esc(about[key])}" maxlength="80" autocomplete="off" ${attrs} /></label>`;
  const options = (id, list) => `<datalist id="${id}">${list.map((x) => `<option value="${x}"></option>`).join('')}</datalist>`;
  return `
    <header class="ci-head">
      <div><h2 id="ci-title">${esc(current.name)}</h2><p class="ci-intro" aria-live="polite"></p></div>
      <button class="ci-close" type="button" aria-label="Close">×</button>
    </header>

    <section class="ci-section" aria-labelledby="ci-about">
      <div class="ci-section-head"><h3 id="ci-about">About the Law Firm</h3><span class="ci-status" aria-live="polite"></span></div>
      <form class="ci-about">
        ${field('competitor', 'Competitor tool they use', 'list="ci-competitors" placeholder="Add a tool"')}
        ${field('territory', 'Territory', 'list="ci-territories"')}
        ${field('phone', 'Phone number', 'type="tel"')}
        ${field('email', 'Email', 'type="email"')}
        ${field('place', 'State', 'list="ci-places"')}
        <label class="ci-field"><span>Assigned GTM lead</span>
          <select name="lead">${about.lead ? '' : '<option value="">Not assigned</option>'}${REPS.map((x) => `<option ${x === about.lead ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        ${options('ci-competitors', COMPETITORS)}${options('ci-territories', TERRITORIES)}${options('ci-places', PLACES.map((p) => p.place))}
      </form>
    </section>
    ${current.account ? enrichSection() : ''}
    ${casesHtml(current.cases)}
    <section class="ci-section" aria-labelledby="ci-people">
      <h3 id="ci-people">Contact List</h3>
      <ul class="ci-contacts">
        ${!current.contacts.length ? '<li><span>No contacts yet.</span></li>' : current.contacts.map((c) => `<li><b>${esc(c.name)}</b><span>${esc(c.role)}</span><span>${esc(c.email)}</span></li>`).join('')}
      </ul>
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
        <p class="ci-error ci-wide" role="alert" hidden></p>
        <div class="ci-buttons ci-wide"><button class="btn ci-main" type="submit">Save</button><button class="btn" type="button" data-ci="cancel">Cancel</button></div>
      </form>
      <div class="ci-list"></div>
    </section>`;
}

// Who added or last changed an activity, when names are known.
function credit(a) {
  const by = data.names?.[a.by], edited = data.names?.[a.editedBy];
  return [by && `Added by ${by}`, edited && `${by ? 'edited' : 'Edited'} by ${edited}`].filter(Boolean).join(', ');
}

function drawActivities() {
  const list = panel.querySelector('.ci-list');
  // A teammate's change can arrive while someone is tabbing through the list.
  const at = list.contains(document.activeElement) ? document.activeElement : null;
  const back = at && { id: at.closest('[data-id]')?.dataset.id, sel: at.dataset.ci ? `[data-ci="${at.dataset.ci}"]` : 'summary' };
  const can = data.state === 'ready';
  const shown = listed();
  list.innerHTML = !shown.length ? `<p class="ci-empty">No activities yet.</p>` : shown.map((a) => `
    <details data-id="${esc(a.id)}" ${closed.has(a.id) ? '' : 'open'}>
      <summary><span class="ci-caret" aria-hidden="true">▶</span><b>${ACTIVITIES[a.type].label}</b><time datetime="${a.date}">${showDate(a.date)}</time></summary>
      <div class="ci-detail">
        <div><p>${esc(a.note) || 'No notes added.'}</p>${a.mine && credit(a) ? `<small>${esc(credit(a))}</small>` : ''}</div>
        ${a.mine && can ? '<span class="ci-tools"><button type="button" data-ci="edit">Edit</button><button type="button" data-ci="remove">Remove</button></span>' : ''}
      </div>
    </details>`).join('');
  if (back) [...list.querySelectorAll('[data-id]')].find((d) => d.dataset.id === back.id)?.querySelector(back.sel)?.focus();
  labelFold();
}

function labelFold() {
  const fold = panel.querySelector('[data-ci="fold"]');
  const shown = listed();
  fold.hidden = !shown.length;
  fold.textContent = shown.some((a) => !closed.has(a.id)) ? 'Collapse All' : 'Expand All';
}

// Show the latest from the store, leaving alone whatever is being typed right now.
function refresh(next) {
  data = next;
  panel.querySelector('.ci-intro').textContent = current.real ? INTRO[data.state].replace('Sample data. ', '') : INTRO[data.state];
  const off = data.state !== 'ready';
  [...panel.querySelector('.ci-about').elements].forEach((f) => {
    f.disabled = off;
    const value = data.about[f.name] ?? current.about[f.name];
    if (f.name in unsaved || f === document.activeElement || f.value === String(value)) return;
    f.value = value;
  });
  panel.querySelector('[data-ci="add"]').disabled = off;
  drawActivities();
}

const status = (text) => { panel.querySelector('.ci-status').textContent = text; };

// Store typed details once there is a pause, on the company they were typed for.
async function saveDetails() {
  clearTimeout(pause);
  if (!Object.keys(unsaved).length) return;
  const patch = unsaved, to = store;
  if (!to) return;
  unsaved = {};
  try {
    await to.saveAbout(patch);
    if (to === store) status('Saved');
  } catch {
    if (to !== store) return;
    unsaved = { ...patch, ...unsaved };
    status('Not saved. Change it again to retry.');
  }
}

// The same form adds an activity, or edits the one passed in.
function showForm(open, activity = null) {
  const form = panel.querySelector('.ci-add');
  const add = panel.querySelector('[data-ci="add"]');
  form.reset();
  form.hidden = !open;
  form.querySelector('.ci-error').hidden = true;
  editing = activity?.id ?? null;
  form.querySelector('[type="submit"]').textContent = editing ? 'Save changes' : 'Save';
  add.setAttribute('aria-expanded', String(open));
  if (!open) { add.focus(); return; }
  if (activity) ['type', 'date', 'note'].forEach((k) => { form.elements[k].value = activity[k] ?? ''; });
  form.elements.type.focus();
  form.scrollIntoView({ block: 'nearest' });
}

// Store the last edit and stop listening. Safe to call more than once.
function finish() {
  if (!store) return;
  saveDetails();
  store.close();
  store = null;
}
function closePanel() {
  finish();
  panel.close();
}

function build() {
  panel = document.createElement('dialog');
  panel.className = 'ci-panel';
  panel.setAttribute('aria-labelledby', 'ci-title');
  document.body.appendChild(panel);

  // A press that starts on the backdrop closes it; dragging out of a field does not.
  panel.addEventListener('mousedown', (e) => { if (e.target === panel) closePanel(); });

  panel.addEventListener('click', async (e) => {
    if (e.target.closest('.ci-close')) { closePanel(); return; }
    const btn = e.target.closest('[data-ci]');
    if (!btn) return;
    const id = btn.closest('[data-id]')?.dataset.id;
    switch (btn.dataset.ci) {
      case 'add': showForm(panel.querySelector('.ci-add').hidden || editing !== null); break;
      case 'cancel': showForm(false); break;
      case 'edit': showForm(true, data.added.find((a) => a.id === id)); break;
      case 'fold': {
        const ids = listed().map((a) => a.id);
        closed = ids.some((x) => !closed.has(x)) ? new Set(ids) : new Set();
        drawActivities();
        break;
      }
      case 'remove':
        btn.disabled = true;
        try {
          await store.remove(id);
          if (editing === id) showForm(false);
          else panel.querySelector('[data-ci="add"]').focus();
          status('');
        } catch { btn.disabled = false; btn.textContent = 'Not removed, try again'; }
        break;
      default:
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
    unsaved[e.target.name] = e.target.value;
    status('Saving…');
    clearTimeout(pause);
    pause = setTimeout(saveDetails, 600);
  });

  panel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    if (!form.matches('.ci-add')) return;
    const f = new FormData(form);
    const activity = { type: f.get('type'), date: f.get('date'), note: f.get('note').trim() };
    const btn = form.querySelector('[type="submit"]');
    const to = store;
    btn.disabled = true;
    try {
      await (editing ? to.edit(editing, activity) : to.add(activity));
      if (to === store) showForm(false);
    } catch {
      if (to !== store) return;
      const error = form.querySelector('.ci-error');
      error.textContent = editing && !data.added.some((a) => a.id === editing)
        ? 'A teammate removed this activity, so it can’t be changed.'
        : 'This wasn’t saved. Please try again.';
      error.hidden = false;
    } finally { btn.disabled = false; }
  });

  // Covers the Escape key. The event can arrive late, after the panel has been opened again.
  panel.addEventListener('close', () => { if (!panel.open) finish(); });
}

export function openCompany(name, glow) {
  if (!panel) build();
  if (panel.open) return;
  finish();
  current = { name, ...companySample(name), cases: lookup(name)?.cases?.(), account: lookup(name)?.account };
  closed = new Set();
  editing = null;
  unsaved = {};
  data = { about: {}, added: [], state: 'loading' };
  panel.innerHTML = panelHtml();
  if (current.account) bindEnrichSection(panel.querySelector('.ci-enrich'), current.account);
  panel.showModal();
  panel.scrollTop = 0;
  panel.querySelector('.ci-close').focus();
  refresh(data);
  const part = glow && panel.querySelector(`[data-part="${glow}"]`);
  if (part) {
    part.classList.add('ci-glow');
    panel.scrollTop = part.offsetTop - panel.querySelector('.ci-head').offsetHeight - 24;
  }
  store = openStore(name, refresh);
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-company]');
  const row = e.target.closest('tr[data-firm]');
  if (link) openCompany(link.dataset.company, link.dataset.glow || (row && 'enrich'));
  // Anywhere else on the row, apart from its own buttons and boxes, or while selecting text to copy.
  else if (row && !e.target.closest('button, a, input, select, label') && !String(getSelection())) openCompany(row.dataset.firm, 'enrich');
});
window.addEventListener('hashchange', () => { if (panel?.open) closePanel(); });
