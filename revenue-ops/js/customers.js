// Customers section on the Forecasting & client management page: one row per
// customer company with users, revenue and their champion.

import { openContact } from './contact.js';
import { companyLink } from '../../js/companyPanel.js';

// SAMPLE DATA (made up companies and people) — replace with real figures.
// Emails use the reserved .example domain and phones the 555-01xx fiction
// range, so nothing here reaches a real person. `linkedin` (profile URL) and
// `slack` ({ team, user } IDs) can be added per champion for direct links.
export const CUSTOMERS = [
  { company: 'Northwind Logistics', currentUsers: 184, allUsers: 220, expected: 1450000, current: 1210000, champion: 'Priya Raman', title: 'VP of Operations', email: 'priya.raman@northwind.example', phone: '(312) 555-0142', startDate: '2021-03-15', reportsTo: { name: 'Daniel Brooks', title: 'Chief Operating Officer' }, championType: 'Executive sponsor' },
  { company: 'Bluefin Analytics', currentUsers: 96, allUsers: 140, expected: 980000, current: 905000, champion: 'Marcus Lee', title: 'Analytics lead', email: 'marcus.lee@bluefin.example', phone: '(617) 555-0158', startDate: '2023-08-01', reportsTo: { name: 'Rachel Simmons', title: 'VP of Data' }, championType: 'Power user' },
  { company: 'Cedar & Pine Health', currentUsers: 212, allUsers: 260, expected: 1320000, current: 1125000, champion: 'Elena Vasquez', title: 'Chief Financial Officer', email: 'elena.vasquez@cedar.example', phone: '(503) 555-0123', startDate: '2019-06-10', reportsTo: { name: 'Michael Grant', title: 'Chief Executive Officer' }, championType: 'Economic buyer' },
  { company: 'Halcyon Retail Group', currentUsers: 58, allUsers: 110, expected: 640000, current: 470000, champion: 'Tom Okafor', title: 'Director of IT', email: 'tom.okafor@halcyon.example', phone: '(404) 555-0177', startDate: '2022-01-24', reportsTo: { name: 'Laura Chen', title: 'Chief Technology Officer' }, championType: 'Technical champion' },
  { company: 'Lumen Financial', currentUsers: 143, allUsers: 150, expected: 1180000, current: 1095000, champion: 'Hannah Becker', title: 'Chief Operating Officer', email: 'hannah.becker@lumen.example', phone: '(212) 555-0119', startDate: '2018-11-05', reportsTo: { name: 'James Whitaker', title: 'Chief Executive Officer' }, championType: 'Executive sponsor' },
  { company: 'Orbital Freight', currentUsers: 37, allUsers: 75, expected: 410000, current: 285000, champion: 'Diego Morales', title: 'Dispatch manager', email: 'diego.morales@orbital.example', phone: '(713) 555-0164', startDate: '2024-04-15', reportsTo: { name: 'Kevin Hart', title: 'Director of Logistics' }, championType: 'Power user' },
  { company: 'Quarry Street Media', currentUsers: 71, allUsers: 90, expected: 560000, current: 520000, champion: 'Aisha Khan', title: 'Head of Finance', email: 'aisha.khan@quarry.example', phone: '(718) 555-0131', startDate: '2020-09-14', reportsTo: { name: 'Olivia Turner', title: 'Chief Financial Officer' }, championType: 'Economic buyer' },
  { company: 'Redwood Civic Labs', currentUsers: 122, allUsers: 180, expected: 890000, current: 760000, champion: 'Sam Whitfield', title: 'Engineering manager', email: 'sam.whitfield@redwood.example', phone: '(415) 555-0186', startDate: '2022-07-11', reportsTo: { name: 'Nadia Rossi', title: 'VP of Engineering' }, championType: 'Technical champion' },
  { company: 'Saltmarsh Energy', currentUsers: 165, allUsers: 200, expected: 1240000, current: 1080000, champion: 'Mei Tanaka', title: 'SVP, Customer Operations', email: 'mei.tanaka@saltmarsh.example', phone: '(206) 555-0145', startDate: '2017-02-20', reportsTo: { name: 'Robert Hayes', title: 'Chief Executive Officer' }, championType: 'Executive sponsor' },
  { company: 'Tidewater Education', currentUsers: 89, allUsers: 130, expected: 720000, current: 610000, champion: 'Jonah Price', title: 'Program director', email: 'jonah.price@tidewater.example', phone: '(757) 555-0172', startDate: '2023-02-06', reportsTo: { name: 'Sarah Collins', title: 'Executive Director' }, championType: 'Power user' },
  { company: 'Vantage Point Studios', currentUsers: 44, allUsers: 60, expected: 450000, current: 395000, champion: 'Clara Novak', title: 'Studio controller', email: 'clara.novak@vantage.example', phone: '(323) 555-0109', startDate: '2021-10-18', reportsTo: { name: 'Ethan Ward', title: 'Head of Studio' }, championType: 'Economic buyer' },
  { company: 'Willowbrook Foods', currentUsers: 103, allUsers: 125, expected: 860000, current: 545000, champion: 'Ravi Patel', title: 'Systems architect', email: 'ravi.patel@willowbrook.example', phone: '(612) 555-0193', startDate: '2020-05-04', reportsTo: { name: 'Monica Reyes', title: 'Director of IT' }, championType: 'Technical champion' },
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
            <td class="num">${num(c.currentUsers)}<span class="sub-val">${pct}% active</span></td>
            <td class="num">${num(c.allUsers)}</td>
            <td class="num">${money(c.expected)}</td>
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
      <p class="note">Sample data. Click a column heading to sort, or a champion to contact them.</p>
    </section>`;
}

export function bindCustomers(root) {
  const box = root.querySelector('.cust-card .table-scroll');
  if (!box) return;
  box.addEventListener('click', (e) => {
    const champ = e.target.closest('.champ-btn');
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
