import { ACCOUNTS, REPS } from './data.js';
import { rng } from './rng.js';
import { createPivot } from '../revenue-ops/js/pivot.js';

// The Analysis Table on Performance: one record per account, with what was done there in the last 30 days.
// Dials are every call placed, and cold calls the ones somebody picked up.
// SAMPLE DATA: all of it is made up, apart from each account's GTM lead.

// How likely an account was worked at all, and how much more likely warmer ones are to book a meeting.
const WORKED = { Unaware: 0.4, Aware: 0.75, Engaged: 0.9, Hot: 1 };
const WARMTH = { Unaware: 1, Aware: 2, Engaged: 4, Hot: 7 };
// Each GTM lead leans on a different channel: the chance of [calling, emailing, using LinkedIn].
const STYLE = [[0.75, 0.5, 0.35], [0.4, 0.8, 0.4], [0.35, 0.45, 0.8], [0.6, 0.6, 0.55]];

const BANDS = {
  meetings: { label: 'Meetings booked', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
  dials: { label: 'Dials', bands: [['None', 0], ['1–2', 2], ['3–5', 5], ['6 or more', Infinity]] },
  emails: { label: 'Email sequences', bands: [['None', 0], ['1', 1], ['2', 2], ['3 or more', Infinity]] },
  linkedin: { label: 'LinkedIn sequences', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
  coldCalls: { label: 'Cold calls', bands: [['None', 0], ['1', 1], ['2 or more', Infinity]] },
};
const bandOf = (key, n) => BANDS[key].bands.find(([, most]) => n <= most)[0];

// booked is how many meetings to share out, so the total matches the rest of the page.
function activity(booked) {
  const rows = ACCOUNTS.map((a) => {
    const r = rng(`performance-${a.name}`);
    const worked = r() < WORKED[a.stage];
    const [calls, emails, linkedin] = STYLE[REPS.indexOf(a.owner)];
    const some = (chance, most) => { const on = r() < chance; const n = 1 + Math.floor(r() ** 2 * most); return worked && on ? n : 0; };
    const dials = some(calls, 8);
    const row = { lead: a.owner, accounts: 1, meetings: 0, dials, emails: some(emails, 4), linkedin: some(linkedin, 3), coldCalls: Math.round(dials * r() * 0.6) };
    // A conversation earns a meeting most often, then an email sequence, then LinkedIn.
    const pull = worked ? WARMTH[a.stage] * (0.1 + row.coldCalls * 1.5 + row.emails * 0.6 + row.linkedin * 0.4) : 0;
    return { row, rank: pull ? r() ** (1 / pull) : 0 };
  });
  const twice = Math.round(booked * 0.15);
  [...rows].sort((x, y) => y.rank - x.rank).slice(0, booked - twice).forEach((x, i) => { x.row.meetings = i < twice ? 2 : 1; });
  return rows.map(({ row }) => ({ ...row, ...Object.fromEntries(Object.keys(BANDS).map((k) => [`${k}Band`, bandOf(k, row[k])])) }));
}

export function createPerformancePivot(booked) {
  const records = activity(booked);
  const aggs = ['sum', 'average', 'min', 'max'];
  return createPivot({
    storeKey: 'finch-revops-performance-pivot',
    records: () => records,
    dimensions: {
      ...Object.fromEntries(Object.entries(BANDS).map(([k, b]) => [`${k}Band`, { label: b.label, order: b.bands.map(([name]) => name) }])),
      lead: { label: 'GTM lead', order: REPS },
    },
    measures: {
      ...Object.fromEntries(Object.entries(BANDS).map(([k, b]) => [k, { label: b.label, format: 'number', aggs }])),
      accounts: { label: 'Number of accounts', format: 'count', aggs: ['count'], plain: true },
    },
    start: { filterFields: ['meetingsBand', 'dialsBand', 'linkedinBand', 'coldCallsBand'], rows: ['lead'], cols: ['emailsBand'], value: { measure: 'meetings', agg: 'sum' } },
    title: 'Analysis Table',
    fieldsTitle: 'Analysis Table fields',
    totalsChoice: false,
    noun: 'accounts',
    intro: 'Slice the last 30 days by meetings booked, dials, email sequences, LinkedIn sequences, cold calls and GTM lead',
    note: 'Sample data. Dials are every call placed, and cold calls are the ones somebody picked up.',
    linkedExample: 'dials and cold calls',
    linked: new Set(['dialsBand|coldCallsBand']),
  });
}
