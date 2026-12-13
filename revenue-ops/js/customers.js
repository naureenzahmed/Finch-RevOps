// Customers section on the Forecasting & client management page: one row per
// customer company with users, revenue and their champion.

import { openContact } from './contact.js';
import { openUsers } from './company-users.js';
import { openExpected } from './expected-revenue.js';
import { companyLink } from '../../js/companyPanel.js';

// SAMPLE DATA (made up companies and people) — replace with real figures.
// Emails use the reserved .example domain and phones the 555-01xx fiction
// range, so nothing here reaches a real person. `linkedin` (profile URL) and
// `slack` ({ team, user } IDs) can be added per champion for direct links.
export const CUSTOMERS = [
  { company: 'Northwind Injury Law', currentUsers: 41, allUsers: 78, expected: 1450000, current: 1210000, champion: 'Priya Raman', title: 'Director of Operations', email: 'priya.raman@northwind.example', phone: '(312) 555-0142', startDate: '2021-03-15', reportsTo: { name: 'Daniel Brooks', title: 'Chief Operating Officer' }, championType: 'Executive sponsor' },
  { company: 'Bluefin Injury Lawyers', currentUsers: 38, allUsers: 54, expected: 980000, current: 905000, champion: 'Marcus Lee', title: 'Lead paralegal', email: 'marcus.lee@bluefin.example', phone: '(617) 555-0158', startDate: '2023-08-01', reportsTo: { name: 'Rachel Simmons', title: 'Head of Litigation Support' }, championType: 'Power user' },
  { company: 'Cedar & Pine Trial Lawyers', currentUsers: 33, allUsers: 92, expected: 1320000, current: 1125000, champion: 'Elena Vasquez', title: 'Chief Financial Officer', email: 'elena.vasquez@cedar.example', phone: '(503) 555-0123', startDate: '2019-06-10', reportsTo: { name: 'Michael Grant', title: 'Managing Partner' }, championType: 'Economic buyer' },
  { company: 'Halcyon Injury Group', currentUsers: 14, allUsers: 39, expected: 640000, current: 470000, champion: 'Tom Okafor', title: 'Director of IT', email: 'tom.okafor@halcyon.example', phone: '(404) 555-0177', startDate: '2022-01-24', reportsTo: { name: 'Laura Chen', title: 'Chief Technology Officer' }, championType: 'Technical champion' },
  { company: 'Lumen Injury Law', currentUsers: 27, allUsers: 85, expected: 1180000, current: 1095000, champion: 'Hannah Becker', title: 'Chief Operating Officer', email: 'hannah.becker@lumen.example', phone: '(212) 555-0119', startDate: '2018-11-05', reportsTo: { name: 'James Whitaker', title: 'Managing Partner' }, championType: 'Executive sponsor' },
  { company: 'Orbital Accident Attorneys', currentUsers: 12, allUsers: 34, expected: 410000, current: 285000, champion: 'Diego Morales', title: 'Intake manager', email: 'diego.morales@orbital.example', phone: '(713) 555-0164', startDate: '2024-04-15', reportsTo: { name: 'Kevin Hart', title: 'Director of Intake' }, championType: 'Power user' },
  { company: 'Quarry Street Legal', currentUsers: 36, allUsers: 59, expected: 560000, current: 520000, champion: 'Aisha Khan', title: 'Head of Finance', email: 'aisha.khan@quarry.example', phone: '(718) 555-0131', startDate: '2020-09-14', reportsTo: { name: 'Olivia Turner', title: 'Chief Financial Officer' }, championType: 'Economic buyer' },
  { company: 'Redwood Injury Lawyers', currentUsers: 19, allUsers: 71, expected: 890000, current: 760000, champion: 'Sam Whitfield', title: 'Case management lead', email: 'sam.whitfield@redwood.example', phone: '(415) 555-0186', startDate: '2022-07-11', reportsTo: { name: 'Nadia Rossi', title: 'Managing Attorney' }, championType: 'Technical champion' },
  { company: 'Saltmarsh Law Group', currentUsers: 46, allUsers: 63, expected: 1240000, current: 1080000, champion: 'Mei Tanaka', title: 'Head of Client Services', email: 'mei.tanaka@saltmarsh.example', phone: '(206) 555-0145', startDate: '2017-02-20', reportsTo: { name: 'Robert Hayes', title: 'Managing Partner' }, championType: 'Executive sponsor' },
  { company: 'Tidewater Injury Law', currentUsers: 42, allUsers: 88, expected: 720000, current: 610000, champion: 'Jonah Price', title: 'Pre-litigation director', email: 'jonah.price@tidewater.example', phone: '(757) 555-0172', startDate: '2023-02-06', reportsTo: { name: 'Sarah Collins', title: 'Managing Partner' }, championType: 'Power user' },
  { company: 'Vantage Point Legal', currentUsers: 23, allUsers: 66, expected: 450000, current: 395000, champion: 'Clara Novak', title: 'Firm controller', email: 'clara.novak@vantage.example', phone: '(323) 555-0109', startDate: '2021-10-18', reportsTo: { name: 'Ethan Ward', title: 'Founding Partner' }, championType: 'Economic buyer' },
  { company: 'Willowbrook Accident Law', currentUsers: 31, allUsers: 47, expected: 860000, current: 545000, champion: 'Ravi Patel', title: 'Legal systems manager', email: 'ravi.patel@willowbrook.example', phone: '(612) 555-0193', startDate: '2020-05-04', reportsTo: { name: 'Monica Reyes', title: 'Director of IT' }, championType: 'Technical champion' },
];

const COLUMNS = [
  { key: 'company', label: 'Company', type: 'text' },
  { key: 'currentUsers', label: 'Current users', type: 'num' },
  { key: 'allUsers', label: 'All users', type: 'num' },
  { key: 'expected', label: 'Expected revenue', type: 'num' },
  { key: 'current', label: 'Current revenue', type: 'num' },
  { key: 'champion', label: 'Champion', type: 'text' },
  { key: 'championType', label: 'Champion type', type: 'text' },
];

let sort = { key: 'expected', dir: -1 };

const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'k');
const num = (v) => v.toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function rows() {
  return [...CUSTOMERS].sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir;
  });
}

function tableHtml() {
  const list = rows();
  const tot = (k) => CUSTOMERS.reduce((s, c) => s + c[k], 0);
  return `
    <table class="cust-table">
      <thead><tr>
        ${COLUMNS.map((c) => {
          const on = sort.key === c.key;
          const aria = on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none';
          return `<th class="${c.type}" aria-sort="${aria}">
            <button type="button" data-key="${c.key}">${c.label}<span class="arrow">${on ? (sort.dir === 1 ? '↑' : '↓') : ''}</span></button>
          </th>`;
        }).join('')}
      </tr></thead>
      <tbody>
        ${list.map((c) => {
          const pct = Math.round((c.currentUsers / c.allUsers) * 100);
          const rev = Math.round((c.current / c.expected) * 100);
          return `<tr>
            <td class="text company">${companyLink(c.company)}</td>
            <td class="num"><button class="champ-btn" type="button" data-users="${esc(c.company)}" aria-haspopup="dialog" aria-label="${num(c.currentUsers)} current users at ${esc(c.company)}">${num(c.currentUsers)}</button><span class="sub-val">${pct}% active</span></td>
            <td class="num">${num(c.allUsers)}</td>
            <td class="num"><button class="champ-btn" type="button" data-expected="${esc(c.company)}" aria-haspopup="dialog" aria-label="${money(c.expected)} expected revenue from ${esc(c.company)}">${money(c.expected)}</button></td>
            <td class="num">${money(c.current)}<span class="sub-val">${rev}% of expected</span></td>
            <td class="text nowrap"><button class="champ-btn" type="button" data-champ="${esc(c.company)}" aria-haspopup="dialog">${esc(c.champion)}</button></td>
            <td class="text"><span class="pill">${esc(c.championType)}</span></td>
          </tr>`;
        }).join('')}
      </tbody>
      <tfoot><tr>
        <td class="text">Total · ${CUSTOMERS.length} companies</td>
        <td class="num">${num(tot('currentUsers'))}</td>
        <td class="num">${num(tot('allUsers'))}</td>
        <td class="num">${money(tot('expected'))}</td>
        <td class="num">${money(tot('current'))}</td>
        <td></td><td></td>
      </tr></tfoot>
    </table>`;
}

export function customersView() {
  return `
    <section class="card cust-card">
      <div class="card-head">
        <div>
          <h2>Customers</h2>
          <p class="sub">Users, revenue and champion for each customer company</p>
        </div>
      </div>
      <div class="table-scroll">${tableHtml()}</div>
      <p class="note">Sample data. Click a column heading to sort, current users to see who they are, expected revenue to see where it comes from, or a champion to contact them.</p>
    </section>`;
}

export function bindCustomers(root) {
  const box = root.querySelector('.cust-card .table-scroll');
  if (!box) return;
  box.addEventListener('click', (e) => {
    const users = e.target.closest('[data-users]');
    if (users) { openUsers(CUSTOMERS.find((c) => c.company === users.dataset.users)); return; }
    const expected = e.target.closest('[data-expected]');
    if (expected) { openExpected(CUSTOMERS.find((c) => c.company === expected.dataset.expected)); return; }
    const champ = e.target.closest('[data-champ]');
    if (champ) { openContact(CUSTOMERS.find((c) => c.company === champ.dataset.champ)); return; }
    const btn = e.target.closest('th button');
    if (!btn) return;
    const key = btn.dataset.key;
    const isText = COLUMNS.find((c) => c.key === key).type === 'text';
    sort = sort.key === key ? { key, dir: -sort.dir } : { key, dir: isText ? 1 : -1 };
    box.innerHTML = tableHtml();
    box.querySelector(`th button[data-key="${key}"]`).focus();
  });
}
