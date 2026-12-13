// Who uses Finch the most, at the top of Incoming Users: the current users ranked by title, state, type
// of law, or injury, from the most hours in Finch to the least, with a filter for each of the four.
// SAMPLE DATA: the people are the ones behind Current users in the Customers table (company-users.js).
// Their state, type of law, injury, and hours are made up here.

import { rng } from '../../js/rng.js';
import { CUSTOMERS } from './customers.js';
import { usersOf } from './company-users.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Where each customer's office is, matching the area code of its champion's phone number.
const OFFICE = {
  'Northwind Injury Law': 'Illinois', 'Bluefin Injury Lawyers': 'Massachusetts', 'Cedar & Pine Trial Lawyers': 'Oregon',
  'Halcyon Injury Group': 'Georgia', 'Lumen Injury Law': 'New York', 'Orbital Accident Attorneys': 'Texas',
  'Quarry Street Legal': 'New York', 'Redwood Injury Lawyers': 'California', 'Saltmarsh Law Group': 'Washington',
  'Tidewater Injury Law': 'Virginia', 'Vantage Point Legal': 'California', 'Willowbrook Accident Law': 'Minnesota',
};

// Typical hours a week in Finch for each title.
const HOURS = {
  'Case Manager': 17, Paralegal: 15, 'Demand Writer': 13.5, 'Medical Records Specialist': 12, 'Intake Specialist': 10.5,
  'Legal Assistant': 9, 'Pre-Litigation Manager': 7.5, 'Personal Injury Attorney': 6, 'Firm leadership': 4, 'Trial Attorney': 3, 'Senior Partner': 1.5,
};
// The champions have titles of their own, so each one joins the closest group. The rest run the firm.
const titleOf = (p) => (HOURS[p.title] ? p.title
  : /paralegal/i.test(p.title) ? 'Paralegal' : /intake/i.test(p.title) ? 'Intake Specialist'
    : /case management/i.test(p.title) ? 'Case Manager' : /pre-litigation/i.test(p.title) ? 'Pre-Litigation Manager' : 'Firm leadership');

// Type of law, how common it is, how much it needs Finch, and how common each injury is in it.
const INJURIES = ['Soft tissue (whiplash, sprains)', 'Fractures', 'Spinal injury', 'Traumatic brain injury', 'Burns', 'Scarring', 'Illness', 'PTSD and emotional distress', 'Fatal injuries'];
const LAW = [
  ['Car accidents', 12, 1.15, [50, 18, 12, 8, 0, 2, 0, 10, 0]],
  ['Truck accidents', 6, 1.25, [12, 28, 28, 22, 4, 2, 0, 4, 0]],
  ['Motorcycle accidents', 5, 1.05, [12, 40, 18, 16, 0, 12, 0, 2, 0]],
  ['Pedestrian and bicycle accidents', 5, 1, [12, 42, 12, 24, 0, 6, 0, 4, 0]],
  ['Premises liability', 8, 0.95, [34, 38, 12, 10, 0, 4, 0, 2, 0]],
  ['Workplace injuries', 5, 0.9, [22, 28, 22, 8, 12, 4, 4, 0, 0]],
  ['Medical malpractice', 4, 1.1, [0, 4, 10, 14, 2, 6, 60, 4, 0]],
  ['Product liability', 3, 0.8, [4, 12, 4, 6, 34, 10, 30, 0, 0]],
  ['Dog bites', 3, 0.65, [8, 6, 0, 0, 0, 64, 0, 22, 0]],
  ['Wrongful death', 3, 0.85, [0, 0, 0, 0, 0, 0, 0, 0, 100]],
];
const INJURY_NEED = [1.05, 1, 1.15, 1.2, 0.95, 0.8, 1.1, 0.75, 0.9];

const pick = (r, weights) => { let x = r() * weights.reduce((a, b) => a + b, 0); return weights.findIndex((w) => (x -= w) < 0); };

const USERS = CUSTOMERS.flatMap((c) => {
  const firm = 0.85 + rng(`firm-usage-${c.company}`)() * 0.35; // some firms have taken to Finch more than others
  return usersOf(c).map((p) => {
    const r = rng(`usage-${c.company}-${p.name}`);
    const title = titleOf(p);
    const [law, , need, injuries] = LAW[pick(r, LAW.map((l) => l[1]))];
    const i = pick(r, injuries);
    return { title, state: OFFICE[c.company], law, injury: INJURIES[i], hours: HOURS[title] * need * INJURY_NEED[i] * firm * (0.8 + r() * 0.4) };
  });
});

const FIELDS = {
  title: { tab: 'Title', all: 'All titles' },
  state: { tab: 'State', all: 'All states' },
  law: { tab: 'Type of law', all: 'All types of law' },
  injury: { tab: 'Injury', all: 'All injuries' },
};
const OPTIONS = Object.fromEntries(Object.keys(FIELDS).map((k) => [k, [...new Set(USERS.map((u) => u[k]))].sort((a, b) => a.localeCompare(b))]));

const state = { by: 'title', filters: {} };
const average = (list) => list.reduce((s, u) => s + u.hours, 0) / list.length;
const hrs = (v) => v.toFixed(1);
const people = (n) => `${n.toLocaleString('en-US')} user${n === 1 ? '' : 's'}`;

// The users that match the filters. The one for the tab in view can be left out, so that its other rows
// stay on screen to compare with and to switch to.
const matching = (except) => USERS.filter((u) => Object.entries(state.filters).every(([k, v]) => k === except || u[k] === v));

function bodyHtml() {
  const { by, filters } = state;
  const list = matching();
  const pool = matching(by);
  const rows = OPTIONS[by].map((name) => ({ name, users: pool.filter((u) => u[by] === name) })).filter((x) => x.users.length)
    .map((x) => ({ name: x.name, n: x.users.length, hours: average(x.users) })).sort((a, b) => b.hours - a.hours);
  const most = rows[0], least = rows[rows.length - 1];
  const middle = pool.length ? average(pool) : 0;
  const tile = (cls, label, name, detail) => `<div class="ut-tile ${cls}"><p>${label}</p><b>${esc(name)}</b><p>${detail}</p></div>`;
  return `
    <div class="ut-controls">
      <div class="dr-presets" role="group" aria-label="Rank by">
        ${Object.entries(FIELDS).map(([k, f]) => `<button type="button" class="dr-preset" data-by="${k}" aria-pressed="${k === by}">${f.tab}</button>`).join('')}
      </div>
      <div class="ut-filters" role="group" aria-label="Filter users">
        ${Object.entries(FIELDS).map(([k, f]) => `
          <select data-only="${k}" aria-label="${f.tab}" class="${filters[k] ? 'on' : ''}">
            <option value="">${f.all}</option>
            ${OPTIONS[k].map((v) => `<option ${filters[k] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
          </select>`).join('')}
        ${Object.keys(filters).length ? '<button type="button" class="btn btn-small" data-ut-clear>Clear filters</button>' : ''}
      </div>
    </div>
    ${rows.length ? `
    <div class="ut-tiles">
      ${tile('most', 'Uses Finch the most', most.name, `${hrs(most.hours)} hours a week per user`)}
      ${rows.length > 1 ? tile('', 'Uses Finch the least', least.name, `${hrs(least.hours)} hours a week per user`) : tile('', 'Uses Finch the least', 'N/A', 'Only one group matches the filters')}
      ${list.length ? tile('', 'Average', `${hrs(average(list))} hours a week`, `${people(list.length)}${Object.keys(filters).length ? ` of ${USERS.length} match the filters` : ' in total'}`) : tile('', 'Average', 'None', 'No users match every filter')}
    </div>
    <div class="ut-key"><span><i class="hi"></i>Above average</span><span><i></i>Below average</span><span>Click a row to filter by it</span></div>
    <ol class="ut-rows">${rows.map((x, i) => `
      <li><button type="button" data-row="${esc(x.name)}" aria-pressed="${filters[by] === x.name}" class="${filters[by] && filters[by] !== x.name ? 'dim' : ''}">
        <span class="ut-rank">${i + 1}</span>
        <span class="ut-name">${esc(x.name)}</span>
        <span class="ut-bar"><i class="${x.hours >= middle ? 'hi' : ''}" style="width:${(x.hours / most.hours) * 100}%"></i></span>
        <span class="ut-hours"><b>${hrs(x.hours)}</b> hrs a week</span>
        <span class="ut-n">${people(x.n)}</span>
      </button></li>`).join('')}
    </ol>` : '<p class="empty-view">No users match these filters.</p>'}`;
}

export function userTypesView() {
  return `
    <section class="card ut" aria-labelledby="ut-title">
      <h2 id="ut-title">Who uses Finch the most</h2>
      <p class="sub">Our current users, ranked from the most time spent in Finch to the least</p>
      <div class="ut-body">${bodyHtml()}</div>
      <p class="note">Sample data. These are the ${USERS.length} current users at the ${CUSTOMERS.length} customers on Forecasting &amp; Client Management. Each user is counted once, under the type of law and the injury they work on the most.</p>
    </section>`;
}

export function bindUserTypes(root) {
  const body = root.querySelector('.ut-body');
  const draw = (focus) => { body.innerHTML = bodyHtml(); body.querySelector(focus)?.focus({ preventScroll: true }); };
  const filter = (k, v) => { if (v) state.filters[k] = v; else delete state.filters[k]; };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.by) { state.by = b.dataset.by; draw(`[data-by="${state.by}"]`); }
    else if (b.dataset.row) {
      filter(state.by, state.filters[state.by] === b.dataset.row ? null : b.dataset.row);
      draw(`[data-row="${CSS.escape(b.dataset.row)}"]`);
    } else { state.filters = {}; draw('[data-by][aria-pressed="true"]'); }
  });
  body.addEventListener('change', (e) => { const k = e.target.dataset.only; if (k) { filter(k, e.target.value); draw(`[data-only="${k}"]`); } });
}
