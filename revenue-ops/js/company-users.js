// The pop-up behind Current users in the Customers table: everyone at the company
// who uses Finch, with their job title and how many cases they are assigned.
// SAMPLE DATA: made-up people, apart from the champion, who is the one in the table.

import { rng } from '../../js/rng.js';
import { anonName } from '../../js/names.js';
import { openPopup } from './popup.js';

// Title, how common it is, and the fewest and most cases someone with it has.
const TITLES = [
  ['Personal Injury Attorney', 5, 18, 45],
  ['Paralegal', 5, 20, 55],
  ['Case Manager', 5, 30, 70],
  ['Legal Assistant', 3, 10, 35],
  ['Demand Writer', 3, 8, 24],
  ['Medical Records Specialist', 2, 15, 40],
  ['Intake Specialist', 2, 5, 20],
  ['Trial Attorney', 2, 6, 18],
  ['Pre-Litigation Manager', 1, 10, 30],
  ['Senior Partner', 1, 3, 12],
];
const WEIGHTS = TITLES.reduce((sum, t) => sum + t[1], 0);
// Champions with one of these titles work on cases. The rest run the firm, so they have none.
const HANDLES_CASES = /paralegal|case management|litigation/i;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const capitals = (title) => title.replace(/\b[a-z](?=[a-z]{2})/g, (c) => c.toUpperCase());

// The same company always gets the same people, most cases first.
export function usersOf(c) {
  const r = rng(`users-${c.company}`);
  const between = (low, high) => low + Math.floor(r() * (high - low + 1));
  const people = [{ name: c.champion, title: capitals(c.title), cases: HANDLES_CASES.test(c.title) ? between(15, 40) : 0, champion: true }];
  const names = new Set();
  for (let i = 0; people.length < c.currentUsers; i++) {
    const name = anonName(`${c.company}-user-${i}`);
    if (names.has(name)) continue;
    names.add(name);
    let x = r() * WEIGHTS;
    const [title, , low, high] = TITLES.find((t) => (x -= t[1]) < 0);
    people.push({ name, title, cases: between(low, high) });
  }
  return people.sort((a, b) => b.cases - a.cases || a.name.localeCompare(b.name));
}

export function openUsers(c) {
  const people = usersOf(c);
  const total = people.reduce((sum, p) => sum + p.cases, 0);
  openPopup({
    title: esc(c.company),
    sub: `${people.length} current users · ${total.toLocaleString('en-US')} cases assigned`,
    body: `
      <table class="us-table">
        <thead><tr><th scope="col">Name</th><th scope="col">Job title</th><th scope="col" class="num">Cases assigned</th></tr></thead>
        <tbody>${people.map((p) => `
          <tr><td><b>${esc(p.name)}</b>${p.champion ? ' <span class="pill">Champion</span>' : ''}</td><td>${esc(p.title)}</td><td class="num">${p.cases}</td></tr>`).join('')}
        </tbody>
      </table>`,
    note: 'Sample data.',
  });
}
