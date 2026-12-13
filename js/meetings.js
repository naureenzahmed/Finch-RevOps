import { ACCOUNTS, TODAY, isoDate } from './data.js';
import { STATUSES, statusOf } from './accountStatus.js';
import { allDeals } from './deals.js';
import { pastStage } from './funnel.js';
import { dayNumber } from './period.js';
import { LEAD_SOURCES } from './salesPivot.js';
import { rng } from './rng.js';
import { CUSTOMERS } from '../revenue-ops/js/customers.js';

// Every discovery, security and pricing meeting we ever booked: one of each for every law firm that got that
// far. They are the same law firms "How deals move from stage to stage" counts, so the totals always match.

export const TYPES = { 'Discovery meeting': 'discovery', 'Security meeting': 'security', 'Pricing meeting': 'pricing' };

// What can earn a meeting, and how often it does: the lead sources in the Analysis Table on Activity Mapping,
// plus people who looked around the website or signed up on it.
const EARNED = { 'Email outbound': 20, 'LinkedIn message': 15, 'Cold call': 13, 'Website signup page': 12, 'Google Ads': 9, 'SEO / organic': 7, 'Website visit': 6, 'Social media': 5, 'Attorney referral': 5, 'Former client referral': 4, TV: 2, Billboards: 2 };
export const EARNED_BY = [...new Set([...Object.keys(EARNED), ...LEAD_SOURCES])];
const ALL_EARNED = EARNED_BY.reduce((sum, s) => sum + (EARNED[s] || 1), 0);

const LAST = dayNumber(isoDate(TODAY));
const SCORED_FROM = dayNumber('2026-10-01'); // nothing could be judged before this

// SAMPLE DATA: the days between meetings, what earned them, and where the account stood. day is when the law
// firm reached its furthest stage, and each stage before that was one to four weeks earlier.
function upTo(stage, day, firm) {
  const r = rng(`meetings-${firm.company}`);
  let x = r() * ALL_EARNED;
  const source = EARNED_BY.find((s) => (x -= EARNED[s] || 1) < 0) || EARNED_BY[0];
  const origin = r();
  const days = [day];
  for (let i = STATUSES.indexOf(stage); i > 0; i--) days.unshift(days[0] - 7 - Math.floor(r() * 22));
  const si = days[0] < SCORED_FROM || origin > 0.5 ? 2 : origin < 0.22 ? 0 : 1; // signal-led, cold, not scored yet
  return days.slice(0, 3).map((d, i) => ({ ...firm, type: TYPES[STATUSES[i]], day: d, si, source }));
}

// mem is what this browser remembers, so a status picked on Accounts counts here too.
let cache = { key: null, list: [] };
export function allMeetings(mem) {
  const key = JSON.stringify(mem.status || {});
  if (cache.key === key) return cache.list;
  const deals = new Map(allDeals(mem).map((d) => [d.a, d]));
  const list = ACCOUNTS.flatMap((a) => {
    const firm = { company: a.name, account: a, book: a.owner };
    const status = statusOf(a, mem);
    if (status) return upTo(status, LAST - deals.get(a).days, firm);
    if (!a.history) return [];
    const stage = pastStage(a);
    if (!STATUSES.includes(stage)) return [];
    const r = rng(`closed-${a.name}`);
    const closed = a.history.lostDate ? dayNumber(isoDate(new Date(a.history.lostDate))) : LAST - 30 - Math.floor(r() * 610);
    return upTo(stage, closed - 5 - Math.floor(r() * 20), firm);
  });
  // The clients in Revenue Operations went through every stage before they started.
  for (const c of CUSTOMERS) list.push(...upTo(STATUSES[STATUSES.length - 1], dayNumber(c.startDate) - 14, { company: c.company, account: null, book: '' }));
  cache = { key, list };
  return list;
}

// Who came to a meeting, and the seat each person has: 0 decision maker, 1 buyer, 2 influencer, 3 no seat.
const SEAT = { dm: 0, buyer: 1, inf: 2 };
export function peopleAt(m) {
  if (!m.account) return [];
  const r = rng(`attended-${m.company}-${m.type}`);
  const came = m.account.people.filter(() => r() < 0.6).map((p) => ({ name: p.name, seat: r() < 0.62 ? 3 : SEAT[p.slotId.split('-').pop()] ?? 2 }));
  return came.length ? came : [{ name: m.account.people[0].name, seat: 3 }];
}
