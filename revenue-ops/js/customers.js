// Customers section on the Forecasting & client management page: one row per
// customer company with users, revenue and their champion.

import { openContact } from './contact.js';
import { openUsers } from './company-users.js';
import { openExpected } from './expected-revenue.js';
import { casesOf, caseTypesOf, casesThisYear } from './customer-cases.js';
import { PRICING } from './assumptions.js';
import { thisYear } from './forecasting.js';
import { CASES_PER_EMPLOYEE } from './users-data.js';
import { rng } from '../../js/rng.js';
import { companyLink } from '../../js/companyPanel.js';
import { titleCase } from '../../js/titleCase.js';

// SAMPLE DATA (made up companies and people): replace with real figures.
// Emails use the reserved .example domain and phones the 555-01xx fiction
// range, so nothing here reaches a real person. `linkedin` (profile URL) and
// `slack` ({ team, user } IDs) can be added per champion for direct links.
// `expected` and `current` only set how big each customer is next to the others: matchGraph()
// below turns them into revenue that adds up to the graph's. share is the percentage of the firm's cases that
// come to us, and the size of the firm follows from it, at the same cases per employee as Incoming Users.
export const CUSTOMERS = [
  { company: 'Northwind Injury Law', currentUsers: 41, share: 53, expected: 1450000, current: 1210000, champion: 'Priya Raman', title: 'Director of Operations', email: 'priya.raman@northwind.example', phone: '(312) 555-0142', startDate: '2021-03-15', reportsTo: { name: 'Daniel Brooks', title: 'Chief Operating Officer' }, championType: 'Executive sponsor' },
  { company: 'Bluefin Injury Lawyers', currentUsers: 38, share: 70, expected: 980000, current: 905000, champion: 'Marcus Lee', title: 'Lead paralegal', email: 'marcus.lee@bluefin.example', phone: '(617) 555-0158', startDate: '2023-08-01', reportsTo: { name: 'Rachel Simmons', title: 'Head of Litigation Support' }, championType: 'Power user' },
  { company: 'Cedar & Pine Trial Lawyers', currentUsers: 33, share: 36, expected: 1320000, current: 1125000, champion: 'Elena Vasquez', title: 'Chief Financial Officer', email: 'elena.vasquez@cedar.example', phone: '(503) 555-0123', startDate: '2019-06-10', reportsTo: { name: 'Michael Grant', title: 'Managing Partner' }, championType: 'Economic buyer' },
  { company: 'Halcyon Injury Group', currentUsers: 14, share: 36, expected: 640000, current: 470000, champion: 'Tom Okafor', title: 'Director of IT', email: 'tom.okafor@halcyon.example', phone: '(404) 555-0177', startDate: '2022-01-24', reportsTo: { name: 'Laura Chen', title: 'Chief Technology Officer' }, championType: 'Technical champion' },
  { company: 'Lumen Injury Law', currentUsers: 27, share: 32, expected: 1180000, current: 1095000, champion: 'Hannah Becker', title: 'Chief Operating Officer', email: 'hannah.becker@lumen.example', phone: '(212) 555-0119', startDate: '2018-11-05', reportsTo: { name: 'James Whitaker', title: 'Managing Partner' }, championType: 'Executive sponsor' },
  { company: 'Orbital Accident Attorneys', currentUsers: 12, share: 35, expected: 410000, current: 285000, champion: 'Diego Morales', title: 'Intake manager', email: 'diego.morales@orbital.example', phone: '(713) 555-0164', startDate: '2024-04-15', reportsTo: { name: 'Kevin Hart', title: 'Director of Intake' }, championType: 'Power user' },
  { company: 'Quarry Street Legal', currentUsers: 36, share: 61, expected: 560000, current: 520000, champion: 'Aisha Khan', title: 'Head of Finance', email: 'aisha.khan@quarry.example', phone: '(718) 555-0131', startDate: '2020-09-14', reportsTo: { name: 'Olivia Turner', title: 'Chief Financial Officer' }, championType: 'Economic buyer' },
  { company: 'Redwood Injury Lawyers', currentUsers: 19, share: 27, expected: 890000, current: 760000, champion: 'Sam Whitfield', title: 'Case management lead', email: 'sam.whitfield@redwood.example', phone: '(415) 555-0186', startDate: '2022-07-11', reportsTo: { name: 'Nadia Rossi', title: 'Managing Attorney' }, championType: 'Technical champion' },
  { company: 'Saltmarsh Law Group', currentUsers: 46, share: 73, expected: 1240000, current: 1080000, champion: 'Mei Tanaka', title: 'Head of Client Services', email: 'mei.tanaka@saltmarsh.example', phone: '(206) 555-0145', startDate: '2017-02-20', reportsTo: { name: 'Robert Hayes', title: 'Managing Partner' }, championType: 'Executive sponsor' },
  { company: 'Tidewater Injury Law', currentUsers: 42, share: 48, expected: 720000, current: 610000, champion: 'Jonah Price', title: 'Pre-litigation director', email: 'jonah.price@tidewater.example', phone: '(757) 555-0172', startDate: '2023-02-06', reportsTo: { name: 'Sarah Collins', title: 'Managing Partner' }, championType: 'Power user' },
  { company: 'Vantage Point Legal', currentUsers: 23, share: 35, expected: 450000, current: 395000, champion: 'Clara Novak', title: 'Firm controller', email: 'clara.novak@vantage.example', phone: '(323) 555-0109', startDate: '2021-10-18', reportsTo: { name: 'Ethan Ward', title: 'Founding Partner' }, championType: 'Economic buyer' },
  { company: 'Willowbrook Accident Law', currentUsers: 31, share: 66, expected: 860000, current: 545000, champion: 'Ravi Patel', title: 'Legal systems manager', email: 'ravi.patel@willowbrook.example', phone: '(612) 555-0193', startDate: '2020-05-04', reportsTo: { name: 'Monica Reyes', title: 'Director of IT' }, championType: 'Technical champion' },
];

// Shares a total out in whole dollars, so that the parts always add up to exactly the total.
function shareOut(total, weights) {
  const all = weights.reduce((s, w) => s + w, 0);
  let sofar = 0, given = 0;
  return weights.map((w) => {
    sofar += w;
    const part = Math.round((total * sofar) / all) - given;
    given += part;
    return part;
  });
}

// Expected revenue adds up to the graph's full-year forecast, and current revenue to what has come in
// so far this year, which grows through the day.
const SIZES = { expected: CUSTOMERS.map((c) => c.expected), current: CUSTOMERS.map((c) => c.current) };
function matchGraph(now) {
  const totals = thisYear(now);
  for (const key of Object.keys(SIZES)) shareOut(totals[key], SIZES[key]).forEach((v, i) => { CUSTOMERS[i][key] = v; });
  // Expected revenue is a whole number of cases at our flat fee, so each customer is rounded to that. The
  // total is still the graph's, to within a few thousand dollars.
  CUSTOMERS.forEach((c) => { c.expected = Math.round(c.expected / PRICING.perCase) * PRICING.perCase; });
  // How much each client has grown: its cases this year next to last year. Last year's are shared out too, so
  // they add up to last year's revenue. SAMPLE DATA: who grew faster is made up.
  const before = shareOut(Math.round(totals.lastYear / PRICING.perCase), CUSTOMERS.map((c, i) => SIZES.expected[i] * (0.6 + rng(`last-year-${c.company}`)() * 0.9)));
  CUSTOMERS.forEach((c, i) => {
    c.cases = casesThisYear(c);
    c.casesBefore = before[i];
    c.growth = c.cases / c.casesBefore;
    c.employees = Math.round(c.cases / (c.share / 100) / CASES_PER_EMPLOYEE);
  });
}
matchGraph(); // before any cases are made, since they add up to the expected revenue

// What each customer's biggest type of case brings in, for the column beside its name. Every case costs the
// same, so that is the type with the most cases.
CUSTOMERS.forEach((c) => { c.topType = caseTypesOf(c)[0]; c.topCases = c.topType.revenue; });

const COLUMNS = [
  { key: 'company', label: 'Company', type: 'text' },
  { key: 'topCases', label: 'Case type driving the most revenue', type: 'num', money: true },
  { key: 'cases', label: 'Cases this year', type: 'num' },
  { key: 'growth', label: 'Growth in cases', type: 'num' },
  { key: 'currentUsers', label: 'Current users', type: 'num' },
  { key: 'expected', label: 'Expected revenue', type: 'num', money: true },
  { key: 'current', label: 'Current revenue', type: 'num', money: true },
  { key: 'champion', label: 'Champion', type: 'text' },
  { key: 'championType', label: 'Champion type', type: 'text' },
];

let sort = { key: 'expected', dir: -1 };

// What each heading is filtered by: a list of names for words, { min, max } as typed for numbers.
let filters = {};
let open = null; // the heading whose menu is open

// "1.2M", "$500k" and "500,000" all work. Anything else that isn't a number is ignored.
function amount(text) {
  const m = /^\$?\s*([\d,]*\.?\d+)\s*([km]?)$/i.exec((text || '').trim());
  return m ? Number(m[1].replace(/,/g, '')) * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] || 1) : null;
}

const isOn = ({ key, type }) => {
  const f = filters[key];
  return Boolean(f) && (type === 'text' ? f.length > 0 : amount(f.min) != null || amount(f.max) != null);
};

const matches = (c) => COLUMNS.filter(isOn).every(({ key, type }) => {
  const f = filters[key];
  if (type === 'text') return f.includes(c[key]);
  return c[key] >= (amount(f.min) ?? -Infinity) && c[key] <= (amount(f.max) ?? Infinity);
});

const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'k');
const num = (v) => Number(v.toFixed(1)).toLocaleString('en-US');
const times = (v) => `${v.toFixed(1)}×`;
const SLOW = 0.8; // growing less than this much of the average is flagged as slow
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function rows() {
  return CUSTOMERS.filter(matches).sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir;
  });
}

function tableHtml() {
  const list = rows();
  const tot = (k) => list.reduce((s, c) => s + c[k], 0);
  const average = CUSTOMERS.reduce((s, c) => s + c.cases, 0) / CUSTOMERS.reduce((s, c) => s + c.casesBefore, 0);
  return `
    <table class="cust-table">
      <thead><tr>
        ${COLUMNS.map((c) => {
          const on = sort.key === c.key;
          const aria = on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none';
          return `<th class="${c.type}" aria-sort="${aria}">
            <button type="button" data-key="${c.key}">${c.label}<span class="arrow">${on ? (sort.dir === 1 ? '↑' : '↓') : ''}</span></button>
            <button type="button" class="cf-btn${isOn(c) ? ' on' : ''}" data-menu="${c.key}" aria-haspopup="dialog" aria-expanded="${open === c.key}" aria-label="Sort and filter ${c.label}${isOn(c) ? ', filtered' : ''}" title="Sort and filter"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12L9.5 8.5V13l-3-1.5v-3z"/></svg></button>
          </th>`;
        }).join('')}
      </tr></thead>
      <tbody>
        ${list.map((c) => {
          const rev = Math.round((c.current / c.expected) * 100);
          return `<tr>
            <td class="text company">${companyLink(c.company)}</td>
            <td class="num"><button class="champ-btn" type="button" data-company="${esc(c.company)}" data-glow="cases" aria-haspopup="dialog" aria-label="${money(c.topCases)} from ${esc(c.topType.type.toLowerCase())} cases at ${esc(c.company)}">${money(c.topCases)}</button><span class="sub-val">${esc(c.topType.type)}, ${num(c.topType.count)} of ${num(casesOf(c).length)} cases</span></td>
            <td class="num">${num(c.cases)}<span class="sub-val">${Math.round(c.share)}% of the firm’s cases</span></td>
            <td class="num">${times(c.growth)}${c.growth < SLOW * average ? ' <span class="pill bad">Slow</span>' : ''}<span class="sub-val">${num(c.casesBefore)} last year</span></td>
            <td class="num"><button class="champ-btn" type="button" data-users="${esc(c.company)}" aria-haspopup="dialog" aria-label="${num(c.currentUsers)} current users at ${esc(c.company)}">${num(c.currentUsers)}</button><span class="sub-val">of about ${num(c.employees)} employees</span></td>
            <td class="num"><button class="champ-btn" type="button" data-expected="${esc(c.company)}" aria-haspopup="dialog" aria-label="${money(c.expected)} expected revenue from ${esc(c.company)}">${money(c.expected)}</button></td>
            <td class="num">${money(c.current)}<span class="sub-val">${rev}% of expected</span></td>
            <td class="text nowrap"><button class="champ-btn" type="button" data-champ="${esc(c.company)}" aria-haspopup="dialog">${esc(c.champion)}</button></td>
            <td class="text"><span class="pill">${esc(c.championType)}</span></td>
          </tr>`;
        }).join('') || `<tr><td class="text cf-none" colspan="${COLUMNS.length}">No companies match these filters.</td></tr>`}
      </tbody>
      <tfoot><tr>
        <td class="text">Total · ${list.length === CUSTOMERS.length ? '' : `${list.length} of `}${CUSTOMERS.length} companies</td>
        <td class="num">${money(tot('topCases'))}</td>
        <td class="num">${num(tot('cases'))}</td>
        <td class="num">${list.length ? times(tot('cases') / tot('casesBefore')) : 'N/A'}</td>
        <td class="num">${num(tot('currentUsers'))}</td>
        <td class="num">${money(tot('expected'))}</td>
        <td class="num">${money(tot('current'))}</td>
        <td></td><td></td>
      </tr></tfoot>
    </table>`;
}

// The menu under a heading: the two ways to sort, then what to show.
function menuHtml({ key, label, type, money: isMoney }) {
  const f = filters[key];
  const asc = type === 'text' ? 'A to Z' : 'Lowest first';
  const desc = type === 'text' ? 'Z to A' : 'Highest first';
  const way = (dir, text) => `<button type="button" data-dir="${dir}" class="${sort.key === key && sort.dir === dir ? 'on' : ''}" aria-pressed="${sort.key === key && sort.dir === dir}">${text}</button>`;
  const values = CUSTOMERS.map((c) => c[key]);
  const show = (v) => (isMoney ? '$' : '') + num(v);
  const field = (end, text, eg) => `<label>${text}<input type="text" data-end="${end}" value="${esc(f?.[end] || '')}" placeholder="${show(eg)}" autocomplete="off" /></label>`;
  return `
    <p class="cf-title">Sort ${titleCase(label)}</p>
    <div class="cf-sort">${way(1, asc)}${way(-1, desc)}</div>
    <p class="cf-title">Filter</p>
    ${type === 'text'
      ? `<div class="cf-list">${[...new Set(values)].sort((a, b) => a.localeCompare(b)).map((v) => `<label><input type="checkbox" value="${esc(v)}" ${f?.includes(v) ? 'checked' : ''} /> ${esc(v)}</label>`).join('')}</div>`
      : `<div class="cf-range">${field('min', 'At least', Math.min(...values))}${field('max', 'At most', Math.max(...values))}</div>`}
    <div class="cf-foot"><button type="button" class="btn btn-small" data-clear>Clear filter</button><button type="button" class="btn btn-small dark" data-done>Done</button></div>`;
}

export function customersView() {
  open = null;
  matchGraph();
  return `
    <section class="card cust-card">
      <div class="card-head">
        <div>
          <h2>Customers</h2>
          <p class="sub">The cases, growth, revenue, and champion for each customer. Current revenue is this year so far, and expected revenue is the full-year forecast, so both totals match the graph above. Cases are for the whole year, at ${`$${num(PRICING.perCase)}`} each, and growth compares them to last year. A client can grow by sending us more of its cases.</p>
        </div>
        <button type="button" class="btn btn-small" data-clear-all ${COLUMNS.some(isOn) ? '' : 'hidden'}>Clear all filters</button>
      </div>
      <div class="table-scroll">${tableHtml()}</div>
      <div class="cf-menu" role="dialog" hidden></div>
      <p class="note">Sample data. Slow means the client’s cases are growing at less than ${SLOW * 100}% of the average for all clients. Click a column heading to sort, or the funnel beside it to filter. You can also click the top case type, current users, or expected revenue to see what is behind them, or a champion to contact them.</p>
    </section>`;
}

// Keeps current revenue the same as the graph each time that is drawn again.
let refresh = null;
export function updateCustomers(now) {
  matchGraph(now);
  refresh?.();
}

export function bindCustomers(root) {
  refresh = null;
  const card = root.querySelector('.cust-card');
  if (!card) return;
  const box = card.querySelector('.table-scroll');
  const menu = card.querySelector('.cf-menu');
  const clearAll = card.querySelector('[data-clear-all]');
  const column = (key) => COLUMNS.find((c) => c.key === key);
  const opener = (key) => box.querySelector(`[data-menu="${key}"]`);

  const draw = () => {
    box.innerHTML = tableHtml();
    clearAll.hidden = !COLUMNS.some(isOn);
  };
  // Leaves the table alone while someone is using it.
  refresh = () => { if (card.isConnected && !open && !box.contains(document.activeElement)) draw(); };
  const outside = (e) => {
    if (!card.isConnected) document.removeEventListener('pointerdown', outside);
    else if (!e.target.closest('.cf-menu, [data-menu]')) close();
  };
  const close = (focus) => {
    if (!open) return;
    const b = opener(open);
    open = null;
    menu.hidden = true;
    b.setAttribute('aria-expanded', 'false');
    if (focus) b.focus();
    document.removeEventListener('pointerdown', outside);
  };
  const show = (key) => {
    close();
    open = key;
    menu.innerHTML = menuHtml(column(key));
    menu.setAttribute('aria-label', `Sort and filter ${column(key).label}`);
    menu.hidden = false;
    const b = opener(key);
    b.setAttribute('aria-expanded', 'true');
    // Rects are in zoomed pixels, style and offsetWidth are not, so undo the site zoom.
    const r = b.getBoundingClientRect();
    const cr = card.getBoundingClientRect();
    const scale = cr.width / card.offsetWidth || 1;
    const left = (r.right - cr.left) / scale - menu.offsetWidth / 2;
    menu.style.left = `${Math.max(12, Math.min(left, card.offsetWidth - menu.offsetWidth - 12))}px`;
    menu.style.top = `${(r.bottom - cr.top) / scale + 8}px`;
    menu.querySelector('button').focus({ preventScroll: true });
    document.addEventListener('pointerdown', outside);
  };

  box.addEventListener('click', (e) => {
    const users = e.target.closest('[data-users]');
    if (users) { openUsers(CUSTOMERS.find((c) => c.company === users.dataset.users)); return; }
    const expected = e.target.closest('[data-expected]');
    if (expected) { openExpected(CUSTOMERS.find((c) => c.company === expected.dataset.expected)); return; }
    const champ = e.target.closest('[data-champ]');
    if (champ) { openContact(CUSTOMERS.find((c) => c.company === champ.dataset.champ)); return; }
    const menuBtn = e.target.closest('[data-menu]');
    if (menuBtn) { if (open === menuBtn.dataset.menu) close(); else show(menuBtn.dataset.menu); return; }
    const btn = e.target.closest('th button');
    if (!btn) return;
    const key = btn.dataset.key;
    sort = sort.key === key ? { key, dir: -sort.dir } : { key, dir: column(key).type === 'text' ? 1 : -1 };
    draw();
    box.querySelector(`th button[data-key="${key}"]`).focus();
  });
  box.addEventListener('scroll', () => close()); // the menu would no longer be under its heading

  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.dir) {
      sort = { key: open, dir: Number(b.dataset.dir) };
      draw();
      menu.querySelectorAll('[data-dir]').forEach((x) => {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-pressed', String(x === b));
      });
    } else if ('clear' in b.dataset) {
      delete filters[open];
      menu.querySelectorAll('input').forEach((i) => { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
      draw();
    } else close(true);
  });
  menu.addEventListener('input', () => {
    filters[open] = column(open).type === 'text'
      ? [...menu.querySelectorAll('input:checked')].map((i) => i.value)
      : Object.fromEntries([...menu.querySelectorAll('[data-end]')].map((i) => [i.dataset.end, i.value]));
    draw();
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && e.target.matches('input'))) { e.preventDefault(); close(true); }
  });
  clearAll.addEventListener('click', () => { close(); filters = {}; draw(); box.querySelector('th button').focus(); });
}
