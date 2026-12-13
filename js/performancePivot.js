import { ACCOUNTS, OFFERING_NAMES, REPS, TODAY, fitOf, isoDate } from './data.js';
import { rng } from './rng.js';
import { load } from './store.js';
import { STATUSES, ODDS, statusOf } from './accountStatus.js';
import { companies } from './salesPivot.js';
import { yearlyPrice } from './deals.js';
import { createPeriod, dayNumber } from './period.js';
import { createPivot } from '../revenue-ops/js/pivot.js';
import { PRICING, SAAS } from '../revenue-ops/js/assumptions.js';

// The Analysis Table on Performance: one record per account, with what was done there in the period picked.
// Dials are every call placed, and cold calls the ones somebody picked up.
// SAMPLE DATA: all of it is made up, apart from each account's GTM lead.

// How likely an account was worked at all, and how much more likely warmer ones are to book a meeting.
const WORKED = { Unaware: 0.4, Aware: 0.75, Engaged: 0.9, Hot: 1 };
const WARMTH = { Unaware: 1, Aware: 2, Engaged: 4, Hot: 7 };
const EARNS = { dials: 0.1, coldCalls: 1.5, emails: 0.6, linkedin: 0.4 };
// Each GTM lead leans on a different channel: the chance of [calling, emailing, using LinkedIn].
const STYLE = [[0.75, 0.5, 0.35], [0.4, 0.8, 0.4], [0.35, 0.45, 0.8], [0.6, 0.6, 0.55], [0.5, 0.35, 0.7], [0.7, 0.75, 0], [0.45, 0.7, 0.5]];

const BANDS = {
  meetings: { label: 'Meetings booked', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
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

// The sample activity starts here, and every account has some for each 30 days since.
const FIRST = '2025-01-01';
const LAST = isoDate(TODAY);
const BLOCK = 30;

// How much each account looks at us, and when that made it an MQL and then an SQL.
// Visits in the last 30 days are the ones the Priority Lead List shows.
const CURIOUS = { Unaware: 0.12, Aware: 0.4, Engaged: 0.65, Hot: 0.8 };
function interest(a, first, last) {
  const events = [];
  for (let b = 0; b * BLOCK <= last - first; b++) {
    const r = rng(`interest-${a.name}-${b}`);
    const newest = last - b * BLOCK;
    const curious = CURIOUS[a.stage] * (1 - b * 0.015);
    const some = (chance, most) => { const on = r() < chance; const n = 1 + Math.floor(r() ** 2 * most); return on ? n : 0; };
    const older = some(curious, 7);
    const n = { visits: b ? older : a.visits || 0, searches: some(curious * 0.5, 3), social: some(curious * 0.6, 3) };
    const latest = !b && n.visits ? dayNumber(isoDate(a.lastVisit)) : newest;
    const found = [];
    for (const what of Object.keys(n)) {
      for (let i = 0; i < n[what]; i++) {
        const top = what === 'visits' ? latest : newest;
        const oldest = newest - BLOCK + 1;
        found.push({ what, day: what === 'visits' && !b && !i ? top : top - Math.floor(r() * (top - oldest + 1)) });
      }
    }
    const score = n.visits * 0.08 + n.searches * 0.15 + n.social * 0.1;
    const qualifies = r() < 1 - Math.exp(-score);
    const day = found.length ? found[Math.floor(r() * found.length)].day : 0;
    const accepted = r() < 0.4;
    const later = day + 2 + Math.floor(r() * 10);
    if (qualifies && found.length) {
      found.push({ what: 'mql', day });
      if (accepted && later <= last) found.push({ what: 'sql', day: later });
    }
    events.push(...found.filter((e) => e.day >= first));
  }
  return events;
}

// Everything done at each account, with the day it happened.
// booked lists how many meetings to share out between two days, so the totals match the rest of the page.
function history(booked) {
  const first = dayNumber(FIRST);
  const last = dayNumber(LAST);
  const rows = ACCOUNTS.map((a) => {
    const [calls, emails, linkedin] = STYLE[REPS.indexOf(a.owner)];
    const events = [];
    for (let b = 0; b * BLOCK <= last - first; b++) {
      const r = rng(`performance-${a.name}${b ? `-${b}` : ''}`);
      // A little less was going on the further back you look.
      const worked = r() < WORKED[a.stage] * (1 - b * 0.015);
      const some = (chance, most) => { const on = r() < chance; const n = 1 + Math.floor(r() ** 2 * most); return worked && on ? n : 0; };
      const dials = some(calls, 8);
      const n = { dials, emails: some(emails, 4), linkedin: some(linkedin, 3) };
      const answered = Math.round(dials * r() * 0.6);
      for (const what of Object.keys(n)) {
        for (let i = 0; i < n[what]; i++) {
          const day = last - b * BLOCK - Math.floor(r() * BLOCK);
          if (day < first) continue;
          events.push({ what, day });
          if (what === 'dials' && i < answered) events.push({ what: 'coldCalls', day });
        }
      }
    }
    return { account: a, events: [...events, ...interest(a, first, last)], meetings: [] };
  });

  booked.forEach(({ from, to, count }) => {
    const start = dayNumber(from);
    const end = dayNumber(to);
    const ranked = rows.map((row) => {
      const worked = row.events.filter((e) => EARNS[e.what] && e.day >= start && e.day <= end);
      // A conversation earns a meeting most often, then an email sequence, then LinkedIn.
      const pull = WARMTH[row.account.stage] * worked.reduce((sum, e) => sum + EARNS[e.what], 0);
      const r = rng(`meeting-${row.account.name}-${from}`);
      return { row, worked, r, rank: pull ? r() ** (1 / pull) : 0 };
    }).filter((x) => x.rank).sort((x, y) => y.rank - x.rank);
    const twice = Math.round(count * 0.15);
    ranked.slice(0, count - twice).forEach(({ row, worked, r }, i) => {
      for (let k = 0; k < (i < twice ? 2 : 1); k++) row.meetings.push({ what: 'meetings', day: worked[Math.floor(r() * worked.length)].day });
    });
  });
  return rows.map(({ account, events, meetings }) => ({ account, lead: account.owner, stage: account.stage, events: [...events, ...meetings] }));
}

// One record per account, counting only what happened between the two days.
function between(rows, [from, to], mem) {
  const start = dayNumber(from);
  const end = dayNumber(to);
  const firms = companies();
  return rows.map(({ account, lead, events }, i) => {
    const row = { lead, offering: fitOf(account).name, ...Object.fromEntries([...Object.keys(BANDS), ...Object.keys(VALUES)].map((k) => [k, 0])) };
    for (const e of events) if (e.day >= start && e.day <= end) row[e.what] += 1;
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

export function createPerformancePivot(booked) {
  updateSaved();
  const rows = history(booked);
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
    note: 'Sample data, starting on 1 January 2025. Dials are every call placed, and cold calls are the ones that somebody picked up. MQL is a marketing qualified lead and SQL is a sales qualified lead. Status is where each account is right now, the same as on the Accounts page, so it does not change with the time period. Expected revenue is one year of the offering that fits each law firm, at the prices on the home page: ' + `${PRICING.share * 100}% of the firm’s contingency fees for Pre-litigation services, or $${SAAS.perUserMonthly} per user per month for Demand engine, with everyone at the firm as a user. That is multiplied by the chance of signing: ` + STATUSES.map((s) => `${s} ${ODDS[s] * 100}%`).join(', ') + '.',
    linkedExample: 'dials and cold calls',
    linked: new Set(['dialsBand|coldCallsBand']),
  });
  // Whether each law firm was ever an MQL and an SQL, for the stage to stage percentages.
  const leads = rows.map(({ account, events }) => ({ account, mql: events.some((e) => e.what === 'mql'), sql: events.some((e) => e.what === 'sql') }));
  return { ...table, leads, teamActivity: (act, stretches) => teamActivity(rows, act, stretches) };
}
