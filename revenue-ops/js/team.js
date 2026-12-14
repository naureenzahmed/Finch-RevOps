// Team bandwidth management page: how much of each person's week is
// already spoken for, what it is spent on, the load over the next six weeks,
// and who has room to take the next account.

import { companyLink } from '../../js/companyPanel.js';
import { allDeals } from '../../js/deals.js';
import { SIGNED } from '../../js/accountStatus.js';
import { load } from '../../js/store.js';

// The names and roles are real. SAMPLE DATA: everything else (hours, accounts, start dates) is made up,
// so replace it with real figures.
// hours: a typical week's committed hours, split by kind of work.
// weeks: committed hours for each of the next six weeks (WEEKS below). Add away: 2 to show someone as on
// leave in the third of them.
const PEOPLE = [
  {
    name: 'Mo Abdulla', role: 'Case management lead',
    hours: { onboarding: 6, renewals: 12, support: 12, checkins: 8 },
    weeks: [38, 40, 30, 38, 36, 36],
    accounts: ['Northwind Injury Law', 'Cedar & Pine Trial Lawyers'],
  },
  {
    name: 'Cole Rider', role: 'Intake lead',
    hours: { onboarding: 4, renewals: 8, support: 10, checkins: 6 },
    weeks: [30, 32, 22, 30, 34, 32],
    accounts: ['Bluefin Injury Lawyers', 'Redwood Injury Lawyers'],
  },
  {
    name: 'Michelle Landazabal', role: 'Paralegal',
    hours: { onboarding: 2, renewals: 6, support: 12, checkins: 4 },
    weeks: [24, 24, 18, 26, 28, 28],
    accounts: ['Quarry Street Legal'],
  },
  {
    name: 'Stacey Matheson', role: 'Intake manager',
    hours: { onboarding: 12, renewals: 10, support: 14, checkins: 8 },
    weeks: [44, 46, 32, 44, 42, 40],
    accounts: ['Halcyon Injury Group', 'Willowbrook Accident Law'],
  },
  {
    name: 'Jenifer June', role: 'Demands lead',
    hours: { onboarding: 4, renewals: 10, support: 10, checkins: 6 },
    weeks: [30, 32, 24, 30, 30, 32],
    accounts: ['Saltmarsh Law Group'],
  },
  {
    name: 'Chandler Kay', role: 'Liens & negotiations lead',
    hours: { onboarding: 4, renewals: 12, support: 12, checkins: 8 },
    weeks: [36, 38, 28, 36, 36, 34],
    accounts: ['Lumen Injury Law'],
  },
  {
    name: 'Rachel Fuld Cohen', role: 'Case setup lead',
    hours: { onboarding: 14, renewals: 4, support: 6, checkins: 4 },
    weeks: [28, 30, 22, 34, 34, 30],
    accounts: ['Tidewater Injury Law'],
  },
  {
    name: 'Lissbeth Jimenez', role: 'Intake specialist',
    hours: { onboarding: 6, renewals: 2, support: 8, checkins: 2 },
    weeks: [18, 20, 12, 22, 24, 26],
    accounts: ['Vantage Point Legal'],
  },
  {
    name: 'Scott Elliott', role: 'Records lead',
    hours: { onboarding: 2, renewals: 8, support: 14, checkins: 6 },
    weeks: [30, 30, 20, 28, 30, 30],
    accounts: ['Orbital Accident Attorneys'],
  },
];

// Each person's bandwidth depends on their role: a 40-hour week, less the hours the role itself needs, such
// as leading other people. What is left is what they can give to accounts. ASSUMPTIONS: change the hours here.
const FULL_WEEK = 40;
const ROLE_TIME = {
  'Intake manager': [6, 'managing the intake team'],
  'Demands lead': [5, 'reviewing the team’s demands'],
  'Case management lead': [4, 'coaching the case managers'],
  'Intake lead': [4, 'reviewing new intakes'],
  'Liens & negotiations lead': [3, 'reviewing liens and settlements'],
  'Case setup lead': [3, 'training on case setup'],
  'Records lead': [3, 'reviewing record requests'],
  Paralegal: [2, 'training and admin'],
  'Intake specialist': [1, 'training'],
};
const TEAM = PEOPLE.map((m) => {
  const [kept, why] = ROLE_TIME[m.role];
  return { ...m, capacity: FULL_WEEK - kept, kept, why };
});

// Monday of this week and the next five.
const fromMonday = (days) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + days, 12); };
const WEEKS = [0, 7, 14, 21, 28, 35];

// The clients we onboard next are the signed contracts on Weekly Pipeline, the earliest signed first: one each
// Monday from next week, shared between these people in turn. SAMPLE DATA: the dates and who takes each one.
const ONBOARDERS = ['Rachel Fuld Cohen', 'Lissbeth Jimenez', 'Michelle Landazabal', 'Scott Elliott', 'Cole Rider'];
const onboardings = () => allDeals(load()).filter((d) => d.status === SIGNED).sort((a, b) => b.days - a.days)
  .map((d, i) => ({ company: d.a.name, who: ONBOARDERS[i % ONBOARDERS.length], start: 7 * (i + 1) })).filter((o) => o.start <= WEEKS[WEEKS.length - 1]);

const WORK = [
  { key: 'onboarding', label: 'Onboarding', color: '#1d5560' },
  { key: 'renewals', label: 'Renewals & expansion', color: '#3e36ee' },
  { key: 'support', label: 'Support & escalations', color: '#c25a1f' },
  { key: 'checkins', label: 'Check-ins & reviews', color: '#8a8f3a' },
];

// Weekly hours a new account takes while it is being onboarded.
const SIZES = [
  { id: 'small', label: 'Small firm (about 4 hours a week)', hours: 4 },
  { id: 'medium', label: 'Mid-size firm (about 6 hours a week)', hours: 6 },
  { id: 'large', label: 'Large firm (about 10 hours a week)', hours: 10 },
];

let size = 'medium';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = (days) => fromMonday(days).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const initials = (name) => name.split(' ').map((w) => w[0]).join('');
const committed = (m) => Object.values(m.hours).reduce((a, b) => a + b, 0);
const pct = (h, cap) => Math.round((h / cap) * 100);

function status(p) {
  if (p > 100) return { id: 'over', label: 'Over capacity' };
  if (p >= 90) return { id: 'full', label: 'Stretched' };
  if (p >= 70) return { id: 'ok', label: 'Balanced' };
  return { id: 'room', label: 'Has room' };
}

function kpisHtml() {
  const cap = TEAM.reduce((a, m) => a + m.capacity, 0);
  const used = TEAM.reduce((a, m) => a + committed(m), 0);
  const over = TEAM.filter((m) => committed(m) > m.capacity).length;
  const open = TEAM.reduce((a, m) => a + Math.max(0, m.capacity - committed(m)), 0);
  const soon = onboardings().length;
  return `
    <div class="kpis">
      <div><span class="k-label">Team capacity in use</span><span class="k-val">${pct(used, cap)}%</span></div>
      <div><span class="k-label">Over capacity</span><span class="k-val">${over} <span class="k-unit">of ${TEAM.length}</span></span></div>
      <div><span class="k-label">Open hours a week</span><span class="k-val">${open}</span></div>
      <div><span class="k-label">Onboardings starting <small>next 6 weeks</small></span><span class="k-val">${soon}</span></div>
    </div>`;
}

function memberHtml(m) {
  const h = committed(m);
  const p = pct(h, m.capacity);
  const s = status(p);
  const next = onboardings().filter((o) => o.who === m.name);
  return `
    <article class="bw-member">
      <header class="bw-head">
        <span class="avatar bw-avatar" aria-hidden="true">${esc(initials(m.name))}</span>
        <div class="bw-who"><h3>${esc(m.name)}</h3><span>${esc(m.role)}</span></div>
        <span class="bw-status bw-${s.id}">${s.label}</span>
      </header>
      <div class="bw-load">
        <span class="bw-pct">${p}%</span>
        <span class="bw-hours">${h} of ${m.capacity} hours a week</span>
      </div>
      <div class="bw-bar" role="img" aria-label="${WORK.map((w) => `${w.label} ${m.hours[w.key]} hours`).join(', ')}">
        ${WORK.map((w) => `<span style="width:${(m.hours[w.key] / Math.max(h, m.capacity)) * 100}%;background:${w.color}" title="${w.label}: ${m.hours[w.key]}h"></span>`).join('')}
        ${h > m.capacity ? '' : `<span class="bw-free" style="width:${((m.capacity - h) / m.capacity) * 100}%"></span>`}
      </div>
      ${h > m.capacity ? `<p class="bw-over-note">${h - m.capacity} hours a week over</p>` : ''}
      <p class="bw-role">${m.capacity} hours for accounts, with ${m.kept} ${m.kept === 1 ? 'hour' : 'hours'} kept for ${esc(m.why)}</p>
      <dl class="ind-stats">
        <div><dt>Accounts</dt><dd>${m.accounts.length}</dd></div>
        <div><dt>Onboarding next 6 weeks</dt><dd>${next.length}</dd></div>
      </dl>
      <div class="bw-lists">
        <p><span class="bw-label">Accounts</span>${m.accounts.map((a) => companyLink(a)).join(', ')}</p>
        ${next.length ? `<p><span class="bw-label">Starting soon</span>${next.map((o) => `${companyLink(o.company)} <span class="bw-date">${day(o.start)}</span>`).join(', ')}</p>` : ''}
      </div>
    </article>`;
}

function heatHtml() {
  return `
    <div class="table-scroll">
      <table class="bw-heat">
        <thead>
          <tr>
            <th class="text" scope="col">Team member</th>
            ${WEEKS.map((w) => `<th scope="col"><span class="bw-wk">Week of</span>${day(w)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${TEAM.map((m) => `
            <tr>
              <th class="text" scope="row">${esc(m.name)}</th>
              ${m.weeks.map((h, i) => {
                if (m.away === i) return '<td class="bw-cell bw-away">On leave</td>';
                const p = pct(h, m.capacity);
                return `<td class="bw-cell bw-${status(p).id}" title="${h} of ${m.capacity} hours">${p}%</td>`;
              }).join('')}
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function nextHtml() {
  const need = SIZES.find((s) => s.id === size).hours;
  const ranked = TEAM
    .map((m) => ({ m, open: m.capacity - committed(m), after: pct(committed(m) + need, m.capacity) }))
    .sort((a, b) => b.open - a.open);
  return `
    <ol class="bw-next">
      ${ranked.map(({ m, open, after }, i) => {
        const fits = after <= 90;
        return `
          <li class="${i === 0 && fits ? 'best' : ''}">
            <span class="avatar bw-avatar" aria-hidden="true">${esc(initials(m.name))}</span>
            <span class="p-main"><b>${esc(m.name)}</b><span>${open > 0 ? `${open} open hours a week` : open === 0 ? 'Fully booked' : `${-open} hours over already`}</span></span>
            <span class="bw-after">${after}% after</span>
            <span class="bw-fit ${fits ? 'yes' : 'no'}">${fits ? (i === 0 ? 'Best fit' : 'Fits') : 'Would stretch'}</span>
          </li>`;
      }).join('')}
    </ol>`;
}

export function teamView() {
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <h2>Team at a glance</h2>
          <p class="sub">Committed hours in a typical week compared to each person’s bandwidth, which is adjusted to their role</p>
        </div>
      </div>
      ${kpisHtml()}
      <p class="note">Sample data.</p>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Team members</h2>
          <p class="sub">Where each person’s week goes. Everyone starts from 40 hours, less the time their role needs</p>
        </div>
        <div class="legend">
          ${WORK.map((w) => `<span><i class="sw" style="background:${w.color}"></i>${w.label}</span>`).join('')}
          <span><i class="sw bw-sw-free"></i>Open</span>
        </div>
      </div>
      <div class="bw-grid">${TEAM.map(memberHtml).join('')}</div>
      <p class="note">Sample data. The firms starting soon are the ones with a signed contract on Weekly Pipeline.</p>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Load over the next six weeks</h2>
          <p class="sub">Committed hours as a share of capacity, week by week</p>
        </div>
        <div class="legend">
          <span><i class="sw bw-room"></i>Under 70%</span>
          <span><i class="sw bw-ok"></i>70–89%</span>
          <span><i class="sw bw-full"></i>90–100%</span>
          <span><i class="sw bw-over"></i>Over 100%</span>
        </div>
      </div>
      ${heatHtml()}
      <p class="note">Sample data.</p>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Who can take the next account</h2>
          <p class="sub">Ranked by open hours. A fit keeps them at or under 90% while they are onboarding</p>
        </div>
        <label class="f-field bw-size">
          <span>New account size</span>
          <select class="bw-size-select">
            ${SIZES.map((s) => `<option value="${s.id}" ${s.id === size ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="bw-next-wrap">${nextHtml()}</div>
      <p class="note">Sample data.</p>
    </section>`;
}

export function bindTeam(root) {
  const select = root.querySelector('.bw-size-select');
  if (!select) return;
  select.addEventListener('change', () => {
    size = select.value;
    root.querySelector('.bw-next-wrap').innerHTML = nextHtml();
  });
}
