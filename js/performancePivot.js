import { OFFERING_NAMES, REPS, fitOf } from './data.js';
import { FIRST, LAST, history } from './history.js';
import { load } from './store.js';
import { STATUSES, ODDS, statusOf } from './accountStatus.js';
import { companies } from './salesPivot.js';
import { yearlyPrice } from './deals.js';
import { allMeetings } from './meetings.js';
import { createPeriod, dayNumber } from './period.js';
import { createPivot } from '../revenue-ops/js/pivot.js';
import { FIRST_YEAR_SHARE, PRICING, REFERRAL } from '../revenue-ops/js/assumptions.js';

// The Analysis Table on Performance: one record per account, with what was done there in the period picked.
// Dials are every call placed, and cold calls the ones somebody picked up.
// What was done comes from js/history.js.

const BANDS = {
  meetings: { label: 'Meetings booked', bands: [['None', 0], ['1', Infinity]] },
  dials: { label: 'Dials', bands: [['None', 0], ['1–2', 2], ['3–5', 5], ['6 or more', Infinity]] },
  emails: { label: 'Email sequences', bands: [['None', 0], ['1', 1], ['2', 2], ['3 or more', Infinity]] },
  linkedin: { label: 'LinkedIn sequences', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
  coldCalls: { label: 'Cold calls', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
  visits: { label: 'Website visits', bands: [['None', 0], ['1–2', 2], ['3–5', 5], ['6 or more', Infinity]] },
  searches: { label: 'Google searches', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
  social: { label: 'Interaction with a social media post', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
};
// What the table can add up, in the order "Why this is built" lists them. MQL and SQL count the times an account was marked as one.
const VALUES = { mql: 'MQL', sql: 'SQL', meetings: 'Meetings booked' };
// Where each account is now, the same as on Accounts. Unlike the rest, it does not depend on the period.
const NO_STATUS = 'No status';
const bandOf = (key, n) => BANDS[key].bands.find(([, most]) => n <= most)[0];

// One record per account, counting only what happened between the two days.
function between(rows, [from, to], mem) {
  const start = dayNumber(from);
  const end = dayNumber(to);
  const firms = companies();
  // Discovery meetings, the same ones as in the chart further down the page.
  const booked = new Set(allMeetings(mem).filter((m) => m.type === 'discovery' && m.day >= start && m.day <= end).map((m) => m.account));
  return rows.map(({ account, lead, events }, i) => {
    const row = { lead, offering: fitOf(account).name, ...Object.fromEntries([...Object.keys(BANDS), ...Object.keys(VALUES)].map((k) => [k, 0])) };
    for (const e of events) if (e.day >= start && e.day <= end) row[e.what] += 1;
    row.meetings = booked.has(account) ? 1 : 0;
    for (const k of Object.keys(BANDS)) row[`${k}Band`] = bandOf(k, row[k]);
    const status = statusOf(account, mem);
    row.status = status || NO_STATUS;
    for (const s of STATUSES) row[s] = s === status ? 1 : 0;
    // A year at the firm's price, times the chance of signing. Left out where there is no status.
    row.expected = status ? Math.round(yearlyPrice(account, firms[i]) * ODDS[status]) : null;
    return row;
  });
}

// What each GTM lead did in each stretch of days, for the GTM team activity chart: sequences started, or
// for warm and cold the accounts reached out to at all, counted once per stretch.
const OUTREACH = new Set(['dials', 'emails', 'linkedin']);
function teamActivity(rows, act, stretches) {
  const counts = stretches.map(() => REPS.map(() => 0));
  const at = new Map();
  stretches.forEach(([from, to], i) => { for (let d = dayNumber(from); d <= dayNumber(to); d++) at.set(d, i); });
  const touched = act === 'warm' || act === 'cold';
  for (const { lead, stage, events } of rows) {
    if (touched && (stage !== 'Unaware') !== (act === 'warm')) continue;
    let hits = events.filter((e) => at.has(e.day) && (touched ? OUTREACH.has(e.what) : e.what === act)).map((e) => at.get(e.day));
    if (touched) hits = new Set(hits);
    for (const i of hits) counts[i][REPS.indexOf(lead)] += 1;
  }
  return counts;
}

const STORE_KEY = 'finch-revops-performance-pivot';
// Brings a layout saved in this browser up to date, once for each change: Status was added to the Filters,
// and later Meetings booked was taken out of them.
function updateSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!saved || (saved.hasStatus && saved.noMeetings)) return;
    let filterFields = saved.filterFields || [];
    const filters = { ...saved.filters };
    if (!saved.hasStatus) filterFields = [...filterFields, 'status'];
    if (!saved.noMeetings) {
      filterFields = filterFields.filter((f) => f !== 'meetingsBand');
      delete filters.meetingsBand;
    }
    localStorage.setItem(STORE_KEY, JSON.stringify({ ...saved, hasStatus: true, noMeetings: true, filterFields, filters }));
  } catch { /* storage blocked: the starting layout is up to date */ }
}

export function createPerformancePivot() {
  updateSaved();
  const rows = history();
  const period = createPeriod({ storeKey: 'finch-revops-performance-period', today: LAST, first: FIRST, start: 'd30' });
  const recordsKey = () => JSON.stringify([period.range(), load().status]);
  let shown = { key: null, records: [] };
  const records = () => {
    const key = recordsKey();
    if (shown.key !== key) shown = { key, records: between(rows, period.range(), load()) };
    return shown.records;
  };
  const aggs = ['sum', 'average', 'min', 'max'];
  const table = createPivot({
    storeKey: STORE_KEY,
    records,
    recordsKey,
    toolbar: period,
    dimensions: {
      ...Object.fromEntries(Object.entries(BANDS).map(([k, b]) => [`${k}Band`, { label: b.label, order: b.bands.map(([name]) => name) }])),
      status: { label: 'Status', order: [...STATUSES, NO_STATUS] },
      offering: { label: 'Best-fit offering', order: OFFERING_NAMES },
      lead: { label: 'GTM lead', order: REPS },
    },
    measures: {
      ...Object.fromEntries(Object.entries(VALUES).map(([k, label]) => [k, { label, format: 'number', aggs }])),
      ...Object.fromEntries(STATUSES.map((s) => [s, { label: s, format: 'number', aggs: ['sum'] }])),
      expected: { label: 'Expected revenue', format: 'money', aggs },
    },
    start: { hasStatus: true, noMeetings: true, filterFields: ['dialsBand', 'linkedinBand', 'coldCallsBand', 'status'], rows: ['lead'], cols: ['emailsBand'], value: { measure: 'meetings', agg: 'sum' } },
    title: 'Analysis Table',
    fieldsTitle: 'Analysis Table fields',
    totalsChoice: false,
    noun: 'accounts',
    intro: 'Pick a time period, then slice it by meetings booked, calls, sequences, interest from the account, status, and GTM lead',
    note: 'Sample data, starting on Jan 1, 2025. Dials are every call placed, and cold calls are the ones that somebody picked up. Meetings booked are discovery meetings, one for each law firm. MQL is a marketing qualified lead and SQL is a sales qualified lead. Status is where each account is right now, the same as on the Accounts page, so it does not change with the time period. Expected revenue is the first year at the price on the home page: ' + `$${PRICING.perCase.toLocaleString('en-US')} for each case the law firm sends us. We assume a new client starts with ${FIRST_YEAR_SHARE * 100}% of its cases, and a Referral partner refers ${REFERRAL.sends * 100}% of them. That is multiplied by the chance of signing: ` + STATUSES.map((s) => `${s} ${ODDS[s] * 100}%`).join(', ') + '.',
    linkedExample: 'dials and cold calls',
    linked: new Set(['dialsBand|coldCallsBand']),
  });
  // Whether each law firm was ever an MQL and an SQL, for the stage to stage percentages.
  const leads = rows.map(({ account, events }) => ({ account, mql: events.some((e) => e.what === 'mql'), sql: events.some((e) => e.what === 'sql') }));
  return { ...table, leads, teamActivity: (act, stretches) => teamActivity(rows, act, stretches) };
}
