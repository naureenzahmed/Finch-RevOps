// Pull analytics, on Activity Mapping in Sales Operations: type what to compare and get it back from the same
// law firms as the Analysis Table below it. The box is the one on Accounts (analytics.js), and it reads
// questions the same way as the one on Activity Mapping by Cases: it looks for words it knows, and says
// so when it doesn't know one. It is not an AI and never guesses.

import { analyticsBox, bindAnalytics, correlation, strength } from './analytics.js';
import { companies, COMPANY_DIMENSIONS as DIMENSIONS } from './salesPivot.js';
import { understand, high, result, FILLER as COMMON } from '../revenue-ops/js/customer-analytics.js';
import { cramersV, strengthOf } from '../revenue-ops/js/pivot.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => '$' + (v >= 999500 ? `${(v / 1e6).toFixed(2)}M` : v >= 9950 ? `${Math.round(v / 1000)}k` : Math.round(v).toLocaleString('en-US'));
const whole = (v) => Math.round(v).toLocaleString('en-US');
const percent = (v) => `${Math.round(v)}%`;
const sum = (list, of) => list.reduce((s, x) => s + of(x), 0);
const MOST = 15; // rows shown in an answer

// of: the number for one law firm. all: worked out for a whole group instead.
const METRICS = {
  companies: { name: 'Number of law firms', show: whole, all: (list) => list.length },
  employees: { name: 'Number of employees', show: whole, of: (c) => c.employees },
  revenue: { name: 'Estimated revenue', show: money, of: (c) => c.revenue },
};

// Longer phrases come first, so "lead source" is not read as just "lead", and "case type" not as just "case".
const WORDS = [
  ['metric', 'employees', /\b(number of )?(employees?|headcount|staff|people|attorneys?|lawyers?)\b|\b(firm )?sizes?\b/],
  ['metric', 'revenue', /\b(estimated |yearly |annual )?revenues?\b/],
  ['group', 'source', /\b(lead |marketing )?sources?\b|\bwhere (they|leads?) came from\b|\boutbound\b|\bchannels?\b/],
  ['group', 'month', /\bmonths?( of (the )?buying signals?)?\b|\bbuying signals?\b|\bover time\b|\btrends?\b/],
  ['group', 'offering', /\b(best[- ]fit )?offerings?\b|\bfit\b/],
  ['group', 'caseType', /\bcase types?\b|\btypes? of cases?\b|\bkinds? of cases?\b/],
  ['group', 'practiceGroup', /\bpractice (groups?|areas?)\b/],
  ['group', 'department', /\bdepartments?\b/],
  ['group', 'court', /\bcourts?\b/],
  ['group', 'stage', /\b(sales |pipeline )?stages?\b|\bhow far along\b/],
  ['group', 'state', /\bstates?\b|\blocations?\b|\bwhere they are\b|\bgeograph(y|ies)\b/],
  ['metric', 'companies', /\b(number of )?(law firms?|firms?|companies|company|accounts?|leads?|prospects?)\b/],
];
const FILLER = new Set([...COMMON].filter((w) => !/^(compan(y|ies)|firms?)$/.test(w)).concat('they', 'them', 'come', 'came', 'get', 'got'));

const EXAMPLES = [
  'Estimated revenue correlated to practice group',
  'Lead source correlated to stage',
  'Number of employees correlated to estimated revenue',
  'How many law firms are in each state?',
];

const HELP = 'Try comparing number of law firms, number of employees, or estimated revenue with each other, or with practice group, case type, best-fit offering, stage, lead source, month of buying signal, state, court, or department.';
const sorry = (why) => ({ html: `<p>${why} ${HELP}</p>` });
const lower = (name) => name[0].toLowerCase() + name.slice(1);
const overall = (m, list) => (m.all ? m.all(list) : sum(list, m.of) / list.length);
const from = (n, more = '') => `From all ${whole(n)} law firms in the Analysis Table.${more}`;

function groupsOf(list, field) {
  const sets = new Map(DIMENSIONS[field].order.map((v) => [v, []]));
  list.forEach((c) => sets.get(c[field])?.push(c));
  return [...sets].filter(([, l]) => l.length);
}

// The rows to show: the highest first, or in order for months.
function shown(rows, field) {
  if (field === 'month') return { rows, more: '' };
  return { rows: rows.slice(0, MOST), more: rows.length > MOST ? ` Showing the top ${MOST} of ${rows.length}.` : '' };
}

// One number for each group, such as estimated revenue by practice group.
function metricByGroup(m, field) {
  const label = DIMENSIONS[field].label;
  const list = companies();
  const counting = m === METRICS.companies;
  const rows = groupsOf(list, field).map(([name, l]) => ({ label: name, value: overall(m, l), extra: whole(l.length), n: l.length }));
  const ranked = [...rows].sort((a, b) => b.value - a.value);
  const few = !counting && [ranked[0], ranked[ranked.length - 1]].some((r) => r.n < 10) ? ' Some groups have fewer than 10 law firms, so keep that in mind.' : '';
  const part = shown(field === 'month' ? rows : ranked, field);
  return result({
    title: `${counting ? m.name : `Average ${lower(m.name)}`} by ${label.toLowerCase()}`,
    text: high(ranked, (r) => m.show(r.value)) + few,
    first: label, second: counting ? 'Law firms' : 'Average', third: counting ? '' : 'Law firms',
    rows: part.rows, show: m.show, from: from(list.length, part.more),
  });
}

// Two numbers: how closely they move together, and the first one at five levels of the second.
function metricByMetric(a, b) {
  const list = companies();
  const r = correlation(list.map(b.of), list.map(a.of));
  if (r === null) return sorry(`Every law firm has the same ${lower(b.name)}, so there is nothing to compare.`);
  const sorted = [...list].sort((x, y) => b.of(x) - b.of(y));
  const levels = [0, 1, 2, 3, 4].map((i) => {
    const l = sorted.slice(Math.round((i * sorted.length) / 5), Math.round(((i + 1) * sorted.length) / 5));
    return [`${b.show(b.of(l[0]))} to ${b.show(b.of(l[l.length - 1]))}`, l];
  });
  const link = Math.abs(r) < 0.1 ? 'There is no clear link' : `There is a ${strength(r)} ${r > 0 ? 'positive' : 'negative'} link`;
  const meaning = Math.abs(r) < 0.3 ? '' : r > 0 ? ' When one is higher, the other tends to be higher too.' : ' When one is higher, the other tends to be lower.';
  return result({
    title: `${a.name} and ${lower(b.name)}`,
    text: `${link} between the two (correlation ${r.toFixed(2).replace('-', '−')}).${meaning}`,
    first: b.name, second: `Average ${lower(a.name)}`, third: 'Law firms',
    rows: levels.map(([label, l]) => ({ label, value: sum(l, a.of) / l.length, extra: whole(l.length) })),
    show: a.show, from: from(list.length),
  });
}

// Two groupings: how strongly they go together, and the most common pairing for each.
function groupByGroup(x, y) {
  const [a, b] = [DIMENSIONS[x], DIMENSIONS[y]];
  const records = companies();
  const v = cramersV(records, x, y);
  const tied = (x === 'caseType' && y === 'practiceGroup') || (x === 'practiceGroup' && y === 'caseType');
  const name = strengthOf(v);
  const list = records.filter((c) => a.order.includes(c[x]) && b.order.includes(c[y]));
  const rows = groupsOf(list, x).map(([label, l]) => {
    const [top, n] = groupsOf(l, y).map(([k, m]) => [k, m.length]).sort((p, q) => q[1] - p[1])[0];
    return { label, value: l.length, extra: `${esc(top)} (${percent((n / l.length) * 100)})` };
  });
  const part = shown(x === 'month' ? rows : rows.sort((p, q) => q.value - p.value), x);
  return result({
    title: `${a.label} and ${b.label.toLowerCase()}`,
    text: tied ? 'These two are linked by definition, since each case type belongs to one practice group.'
      : `${name === 'none' ? 'There is no clear link' : `There is a ${name} link`} between the two (${(v || 0).toFixed(2)} on a scale from 0 to 1).`,
    first: a.label, second: 'Law firms', third: `Most common ${b.label.toLowerCase()}`,
    rows: part.rows, show: whole, from: from(list.length, part.more),
  });
}

export function answer(text) {
  const { metrics: found, groups, unknown } = understand(text, WORDS, FILLER);
  if (unknown.length) return sorry(`I can’t pull that from the law firms, since I don’t know “${esc(unknown.slice(0, 3).join(' '))}” here.`);
  // "law firms" is often just part of the sentence, as in "the revenue of law firms".
  const metrics = found.length > 1 || (found.length && groups.length) ? found.filter((k) => k !== 'companies') : found;
  if (groups.length === 2 && !metrics.length) return groupByGroup(...groups);
  if (metrics.length + groups.length > 2) return sorry('I can only compare two things at a time.');
  if (groups.length) return metricByGroup(METRICS[metrics[0] || 'companies'], groups[0]);
  if (metrics.length === 2) {
    const [a, b] = metrics.map((k) => METRICS[k]);
    const grouped = [a, b].find((m) => !m.of);
    return grouped ? sorry(`${grouped.name} is worked out for a group of law firms, so pick a group to split it by.`) : metricByMetric(a, b);
  }
  if (metrics.length) return metricByGroup(METRICS[metrics[0]], 'practiceGroup');
  return sorry('I can’t tell what to compare.');
}

const ui = { chat: [], draft: '' };

export const companyAnalyticsView = () => `<div class="mx-an">${analyticsBox(ui, EXAMPLES)}</div>`;

export function bindCompanyAnalytics(root) {
  const el = root.querySelector('.mx-an');
  const bind = () => bindAnalytics(el, ui, { reply: answer, redraw: () => { el.innerHTML = analyticsBox(ui, EXAMPLES); bind(); } });
  bind();
}
