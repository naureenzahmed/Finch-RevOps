// Pull analytics, on Activity Mapping by Cases: type what to compare and get it
// back from all of the cases. The box is the one on Accounts (js/analytics.js), and it reads questions
// the same way as the one above Customers (customer-analytics.js): it looks for words it knows, and
// says so when it doesn't know one. It is not an AI and never guesses.

import { analyticsBox, bindAnalytics, correlation, strength } from '../../js/analytics.js';
import { RECORDS, DIMENSIONS, SETTLED_STAGES } from './cases-data.js';
import { understand, high, result, FILLER as COMMON } from './customer-analytics.js';
import { cramersV, strengthOf, BY_DEFINITION } from './pivot.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => '$' + (v >= 999500 ? `${(v / 1e6).toFixed(2)}M` : v >= 9950 ? `${Math.round(v / 1000)}k` : Math.round(v).toLocaleString('en-US'));
const whole = (v) => Math.round(v).toLocaleString('en-US');
const one = (v) => v.toFixed(1);
const percent = (v) => `${Math.round(v)}%`;
const sum = (list, of) => list.reduce((s, x) => s + of(x), 0);
const settled = (c) => SETTLED_STAGES.includes(c.stage);
const MOST = 15; // rows shown in an answer

// of: the number for one case, or null where it has none yet. A group of cases shows the average, or
// the total with total: true. all: worked out for a whole group instead, so it has no number per case.
const METRICS = {
  cases: { name: 'Number of cases', show: whole, all: (list) => list.length },
  settled: { name: 'Share of cases settled', show: percent, of: (c) => (settled(c) ? 100 : 0) },
  value: { name: 'Expected value', show: money, of: (c) => c.value },
  settlement: { name: 'Settlement', show: money, of: (c) => c.settlement },
  fee: { name: 'Fees earned', show: money, total: true, of: (c) => c.fee },
  medicals: { name: 'Medical bills', show: money, of: (c) => c.medicals },
  marketingReturn: { name: 'Return on marketing (fees earned per $1)', show: (v) => `$${v.toFixed(2)}`, all: (list) => sum(list, (c) => c.fee || 0) / sum(list, (c) => c.marketingCost) },
  marketingCost: { name: 'Marketing cost', show: money, of: (c) => c.marketingCost },
  ytdToDemand: { name: 'YTD days from intake to demand', show: whole, of: (c) => c.ytdToDemand },
  daysToDemand: { name: 'Days from intake to demand', show: whole, of: (c) => c.daysToDemand },
  recordsDays: { name: 'Days to get medical records', show: whole, of: (c) => c.timeline && c.timeline.records.days },
  carrierDays: { name: 'Days for the carrier to respond', show: whole, of: (c) => c.timeline && c.timeline.carrier.days },
  negotiationDays: { name: 'Days in negotiation', show: whole, of: (c) => c.timeline && c.timeline.negotiation.days },
  negotiationTouches: { name: 'Touchpoints during negotiation', show: one, of: (c) => c.timeline && c.timeline.negotiation.touchpoints },
  daysToSettle: { name: 'Days from demand to settlement', show: whole, of: (c) => c.daysToSettle },
  openDays: { name: 'Days open (open cases)', show: whole, of: (c) => (settled(c) ? null : c.daysOpen) },
  touchpoints: { name: 'Touchpoints', show: one, of: (c) => c.touchpoints },
  responseHours: { name: 'Hours to reply to a client', show: one, of: (c) => c.responseHours },
};

// Longer phrases come first, so "injury type" is not read as just "injury".
const WORDS = [
  ['metric', 'ytdToDemand', /\b(ytd|year to date) (days |time )?(from )?(intake to )?demand( days)?\b/],
  ['metric', 'daysToDemand', /\b(days |time |how long )?(from )?intake to demand( days)?\b|\b(days|time) to demand\b/],
  ['metric', 'daysToSettle', /\b(days |time |how long )?(from )?demand to settlement( days)?\b|\b(days|time) to (settlement|settle)\b/],
  ['metric', 'recordsDays', /\b(days |time |how long )?(to (get|receive) )?(the )?medical records\b/],
  ['metric', 'carrierDays', /\bcarrier (response|requests?)( times?| days)?\b/],
  ['metric', 'negotiationTouches', /\bnegotiations? touch ?points?\b|\btouch ?points? (in|of|during|for) (the )?negotiations?\b/],
  ['metric', 'negotiationDays', /\b(days |time )?(in |to )?(negotiations?|negotiate)( times?| days)?\b/],
  ['metric', 'marketingReturn', /\bmarketing returns?\b|\breturns? on marketing\b|\bfees?( earned)? per (\$1|dollar) of marketing\b|\broi\b/],
  ['metric', 'marketingCost', /\bmarketing (costs?|spend|spending)\b|\bcosts? per case\b/],
  ['group', 'practiceGroup', /\bpractice (groups?|areas?)\b/],
  ['group', 'caseType', /\bcase types?\b|\b(types?|kinds?) of cases?\b/],
  ['group', 'injuryType', /\binjury types?\b|\b(types?|kinds?) of injur(y|ies)\b/],
  ['group', 'injury', /\binjur(y|ies)\b/],
  ['group', 'valueTier', /\b(value |severity )?tiers?\b|\bseverity\b/],
  ['group', 'coverage', /\binsurance( coverage)?\b|\bcoverage\b/],
  ['group', 'clarity', /\bliability( clarity)?\b/],
  ['group', 'causation', /\bcausation\b/],
  ['group', 'solStatus', /\bsol( deadlines?| status)?\b|\bstatutes? of limitations?\b|\bdeadlines?\b/],
  ['group', 'source', /\b(marketing |lead )?sources?\b|\breferrals?\b|\bmarketing\b/],
  ['group', 'caseManager', /\b(case )?team leads?\b|\bcase managers?\b|\bmanagers?\b/],
  ['group', 'defendant', /\bdefendants?( types?)?\b/],
  ['group', 'department', /\bdepartments?\b/],
  ['group', 'court', /\bcourts?\b/],
  ['group', 'stage', /\b(case )?stages?\b/],
  ['group', 'state', /\bstates?\b/],
  ['group', 'month', /\bmonths?( opened)?\b|\bmonthly\b|\bover time\b|\btrends?\b/],
  ['metric', 'value', /\b(expected |case )values?\b|\bvalues?\b|\bworth\b/],
  ['metric', 'medicals', /\bmedical (bills?|costs?|specials?)\b/],
  ['metric', 'fee', /\bfees?( earned)?\b|\brevenue\b/],
  ['metric', 'settlement', /\bsettlements?( amounts?)?\b/],
  ['metric', 'settled', /\b(share of |percent of |percentage of )?(cases )?settled( cases)?\b|\bsettle\b|\bsettlement rate\b/],
  ['metric', 'openDays', /\bdays open\b|\bage of (open )?cases\b|\bopen days\b/],
  ['metric', 'touchpoints', /\btouch ?points?\b/],
  ['metric', 'responseHours', /\b(client )?(response|reply)( times?| hours?)?\b|\bhours to reply( to a client)?\b/],
  ['metric', 'cases', /\bcases?\b/],
];
const FILLER = new Set([...COMMON, 'clients', 'driving', 'drives', 'long', 'one', 'opened', 'take', 'takes', 'time', 'days']);

const EXAMPLES = [
  'Expected value correlated to injury type',
  'Touchpoints correlated to days from intake to demand',
  'Fees earned correlated to marketing source',
  'How many cases does each case team lead have?',
];

const HELP = 'Try comparing number of cases, share settled, expected value, settlement, fees, medical bills, marketing cost or return, days to demand or settlement, days to get medical records, days in negotiation, touchpoints, or response time with each other, or with practice group, case type, injury, tier, stage, marketing source, case manager, defendant, state, or month.';
const sorry = (why) => ({ html: `<p>${why} ${HELP}</p>` });
const lower = (name) => (/^YTD/.test(name) ? name : name[0].toLowerCase() + name.slice(1));
const has = (m) => (c) => m.of(c) != null;
const overall = (m, list) => (m.all ? m.all(list) : sum(list, m.of) / (m.total ? 1 : list.length));
const from = (n, more = '') => (n < RECORDS.length ? `From the ${whole(n)} of ${whole(RECORDS.length)} cases that have this information.${more}` : `From ${whole(n)} cases opened in the last two years.${more}`);

function groupsOf(list, field) {
  const sets = new Map(DIMENSIONS[field].order.map((v) => [v, []]));
  list.forEach((c) => sets.get(c[field]).push(c));
  return [...sets].filter(([, l]) => l.length);
}

// The rows to show: the highest first, or in order for months.
function shown(rows, field) {
  if (field === 'month') return { rows, more: '' };
  return { rows: rows.slice(0, MOST), more: rows.length > MOST ? ` Showing the top ${MOST} of ${rows.length}.` : '' };
}

// One number for each group, such as fees by marketing source.
function metricByGroup(m, field) {
  const label = DIMENSIONS[field].label;
  // Months only go back 24, so the few cases opened just before that are left out.
  const list = RECORDS.filter((c) => (!m.of || has(m)(c)) && DIMENSIONS[field].order.includes(c[field]));
  const counting = m === METRICS.cases;
  const rows = groupsOf(list, field).map(([name, l]) => ({ label: name, value: overall(m, l), extra: whole(l.length), n: l.length }));
  const ranked = [...rows].sort((a, b) => b.value - a.value);
  const few = !counting && [ranked[0], ranked[ranked.length - 1]].some((r) => r.n < 10) ? ' Some groups have fewer than 10 cases, so keep that in mind.' : '';
  const part = shown(field === 'month' ? rows : ranked, field);
  return result({
    title: `${counting || m.all || m.total || m === METRICS.settled ? m.name : `Average ${lower(m.name)}`} by ${label.startsWith('SOL') ? label : label.toLowerCase()}`,
    text: high(ranked, (r) => m.show(r.value)) + few,
    first: label, second: counting ? 'Cases' : m.total ? 'Total' : m.all || m === METRICS.settled ? 'Result' : 'Average', third: counting ? '' : 'Cases',
    rows: part.rows, show: m.show, from: from(list.length, part.more),
  });
}

// Two numbers: how closely they move together, and the first one at five levels of the second.
function metricByMetric(a, b) {
  const list = RECORDS.filter((c) => has(a)(c) && has(b)(c));
  const r = correlation(list.map(b.of), list.map(a.of));
  if (r === null) return sorry(`Every case with a number for ${lower(a.name)} has the same ${lower(b.name)}, so there is nothing to compare.`);
  const sorted = [...list].sort((x, y) => b.of(x) - b.of(y));
  const levels = b === METRICS.settled
    ? [['Not settled', list.filter((c) => !settled(c))], ['Settled', list.filter(settled)]]
    : [0, 1, 2, 3, 4].map((i) => {
      const l = sorted.slice(Math.round((i * sorted.length) / 5), Math.round(((i + 1) * sorted.length) / 5));
      return [`${b.show(b.of(l[0]))} to ${b.show(b.of(l[l.length - 1]))}`, l];
    });
  const link = Math.abs(r) < 0.1 ? 'There is no clear link' : `There is a ${strength(r)} ${r > 0 ? 'positive' : 'negative'} link`;
  const meaning = Math.abs(r) < 0.3 ? '' : r > 0 ? ' When one is higher, the other tends to be higher too.' : ' When one is higher, the other tends to be lower.';
  return result({
    title: `${a.name} and ${lower(b.name)}`,
    text: `${link} between the two (correlation ${r.toFixed(2).replace('-', '−')}).${meaning}`,
    first: b.name, second: a === METRICS.settled ? 'Share settled' : `Average ${lower(a.name)}`, third: 'Cases',
    rows: levels.map(([label, l]) => ({ label, value: sum(l, a.of) / l.length, extra: whole(l.length) })),
    show: a.show, from: from(list.length),
  });
}

// Two groupings: how strongly they go together, and the most common pairing for each.
function groupByGroup(x, y) {
  const [a, b] = [DIMENSIONS[x], DIMENSIONS[y]];
  const v = cramersV(RECORDS, x, y);
  const tied = BY_DEFINITION.has(`${x}|${y}`) || BY_DEFINITION.has(`${y}|${x}`);
  const name = strengthOf(v);
  const list = RECORDS.filter((c) => a.order.includes(c[x]) && b.order.includes(c[y]));
  const rows = groupsOf(list, x).map(([label, l]) => {
    const [top, n] = groupsOf(l, y).map(([k, m]) => [k, m.length]).sort((p, q) => q[1] - p[1])[0];
    return { label, value: l.length, extra: `${esc(top)} (${percent((n / l.length) * 100)})` };
  });
  const part = shown(x === 'month' ? rows : rows.sort((p, q) => q.value - p.value), x);
  return result({
    title: `${a.label} and ${b.label.startsWith('SOL') ? b.label : b.label.toLowerCase()}`,
    text: tied ? 'These two are linked by definition, since one follows from the other.'
      : `${name === 'none' ? 'There is no clear link' : `There is a ${name} link`} between the two (${(v || 0).toFixed(2)} on a scale from 0 to 1).`,
    first: a.label, second: 'Cases', third: `Most common ${b.label.startsWith('SOL') ? b.label : b.label.toLowerCase()}`,
    rows: part.rows, show: whole, from: from(list.length, part.more),
  });
}

export function answer(text) {
  const { metrics: found, groups, unknown } = understand(text, WORDS, FILLER);
  if (unknown.length) return sorry(`I can’t pull that from the cases, since I don’t know “${esc(unknown.slice(0, 3).join(' '))}” here.`);
  // "cases" is often just part of the sentence, as in "the expected value of cases".
  const metrics = found.length + groups.length > 1 && found.length > 1 ? found.filter((k) => k !== 'cases') : found;
  if (groups.length === 2 && (!metrics.length || metrics[0] === 'cases')) return groupByGroup(...groups);
  if (metrics.length + groups.length > 2) return sorry('I can only compare two things at a time.');
  if (groups.length) return metricByGroup(METRICS[metrics[0] || 'cases'], groups[0]);
  if (metrics.length === 2) {
    const [a, b] = metrics.map((k) => METRICS[k]);
    const grouped = [a, b].find((m) => !m.of);
    return grouped ? sorry(`${grouped.name} is worked out for a group of cases, so pick a group to split it by.`) : metricByMetric(a, b);
  }
  if (metrics.length) return metricByGroup(METRICS[metrics[0]], 'practiceGroup');
  return sorry('I can’t tell what to compare.');
}

const ui = { chat: [], draft: '' };

export const caseAnalyticsView = () => `<div class="case-an">${analyticsBox(ui, EXAMPLES)}</div>`;

export function bindCaseAnalytics(root) {
  const el = root.querySelector('.case-an');
  const bind = () => bindAnalytics(el, ui, { reply: answer, redraw: () => { el.innerHTML = analyticsBox(ui, EXAMPLES); bind(); } });
  bind();
}
