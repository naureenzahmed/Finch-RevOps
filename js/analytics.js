import { SIZES, AREA_NAMES, OFFERING_NAMES, STAGES, committee, fitOf } from './data.js';
import { STAGE_RANK } from './shared.js';
import { titleCase } from './titleCase.js';

// Pull analytics, on Accounts: type what to compare and get it back from the accounts on the page.
// It looks for words it knows, such as "points" and "firm size". It is not an AI and never guesses:
// if it can't tell what is being asked, it says what it can answer.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const filledRoles = (a) => committee(a).filter((r) => r.state !== 'gap').length;

// What can be measured. share: the percentage of accounts where of() is true; otherwise an average.
const METRICS = {
  points: { words: /\bpoints?\b|\bscor(e|es|ing)\b/, name: 'Average points', of: (a) => a.points },
  replies: { words: /\brepl(y|ies|ied)\b|\brespon(se|ses|d|ded)\b|\banswer/, name: 'Accounts that replied to an email', share: true, of: (a) => a.activity?.what === 'Replied to an email' },
  moved: { words: /\bmov(ed|ing|e)\b/, name: 'Accounts that moved up a stage', share: true, of: (a) => Boolean(a.prevStage) && STAGE_RANK[a.stage] < STAGE_RANK[a.prevStage] },
  engaged: { words: /\bengaged\b|\bhot\b|\bwarm\b/, name: 'Accounts that are Engaged or Hot', share: true, of: (a) => a.stage === 'Engaged' || a.stage === 'Hot' },
  active: { words: /\bactiv(e|ity)\b|\bengagement\b/, name: 'Accounts active in the last 30 days', share: true, of: (a) => Boolean(a.activity) },
  lost: { words: /\blost\b|\bpast deals?\b|\bhistory\b/, name: 'Accounts with a lost deal', share: true, of: (a) => Boolean(a.history) },
  committee: { words: /\bcommittees?\b|\bcoverage\b|\bgaps?\b|\broles?\b/, name: 'Average Buying Committee roles filled (out of 3)', of: filledRoles },
  count: { words: /\bhow many\b|\bnumber of\b|\bcount\b/, name: 'Number of accounts', count: true },
};

// What it can be compared across. ordered: the groups run from low to high, so a link can be measured.
const GROUPS = {
  area: { words: /\bpractices?\b|\bareas?\b|\bkinds? of (work|case)\b|\bcase types?\b|\bmarkets?\b/, name: 'practice area', list: AREA_NAMES, of: (a) => a.area },
  offering: { words: /\bofferings?\b|\bproducts?\b|\bbest fit\b|\bservices\b|\bdemand engine\b|\breferral partners?\b/, name: 'offering', list: OFFERING_NAMES, of: (a) => fitOf(a).name },
  size: { words: /\bsizes?\b|\bemployees?\b|\bheadcount\b/, name: 'firm size', list: SIZES, of: (a) => a.size, ordered: true },
  stage: { words: /\bstages?\b|\bsales cycle\b|\bfunnel\b/, name: 'stage', list: [...STAGES].reverse(), of: (a) => a.stage, ordered: true },
  committee: { words: METRICS.committee.words, name: 'Buying Committee roles filled', list: ['0 of 3', '1 of 3', '2 of 3', '3 of 3'], of: (a) => `${filledRoles(a)} of 3`, ordered: true },
  active: { words: METRICS.active.words, name: 'recent activity', list: ['No recent activity', 'Active in 30 days'], of: (a) => (a.activity ? 'Active in 30 days' : 'No recent activity'), ordered: true },
  lost: { words: METRICS.lost.words, name: 'past deals', list: ['No lost deal', 'Has a lost deal'], of: (a) => (a.history ? 'Has a lost deal' : 'No lost deal'), ordered: true },
};

const EXAMPLES = [
  'Points correlated to firm size',
  'Email replies correlated to practice area',
  'Activity correlated to Buying Committee coverage',
  'How many accounts are in each stage?',
];

const HELP = 'Try comparing points, replies, activity, engaged accounts, accounts that moved up, lost deals, or Buying Committee coverage with practice area, offering, firm size, or stage.';

function understand(text) {
  const t = text.toLowerCase();
  if (/\b(trends?|over time|months?|monthly|weeks?|weekly|quarters?|years?|revenue|forecasts?)\b/.test(t)) return null;
  const found = (set) => Object.keys(set).filter((k) => set[k].words.test(t)).sort((x, y) => t.search(set[x].words) - t.search(set[y].words));
  const metrics = found(METRICS), groups = found(GROUPS);
  // Some words, such as "activity", can be either side. A word that can only be one side goes there first.
  const metric = metrics.find((k) => !GROUPS[k]) || metrics.find((k) => groups.some((g) => g !== k));
  const only = groups.filter((k) => !METRICS[k]);
  const group = only[0] || groups.find((k) => k !== metric);
  if (!group || (!metric && only.length !== 1)) return null;
  return { metric: METRICS[metric || 'count'], group: GROUPS[group] };
}

const mean = (xs) => xs.reduce((n, x) => n + x, 0) / xs.length;

// How closely two lists of numbers move together, from -1 to 1. null when one of them never changes.
export function correlation(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  const sum = (f) => xs.reduce((n, x, i) => n + f(x - mx, ys[i] - my), 0);
  const spread = Math.sqrt(sum((x) => x * x) * sum((_, y) => y * y));
  return spread ? sum((x, y) => x * y) / spread : null;
}

export const strength = (r) => (Math.abs(r) < 0.3 ? 'weak' : Math.abs(r) < 0.6 ? 'moderate' : 'strong');

// Answers one question about the accounts given. Returns { html }.
export function answer(text, accounts, from) {
  const asked = understand(text);
  if (!asked) return { html: `<p>I can’t pull that from this page’s data. ${HELP}</p>` };
  if (!accounts.length) return { html: '<p>There are no accounts to compare.</p>' };
  const { metric, group } = asked;
  const rows = group.list.map((label) => {
    const inGroup = accounts.filter((a) => group.of(a) === label);
    const value = metric.count ? inGroup.length : inGroup.length ? mean(inGroup.map((a) => Number(metric.of(a)))) * (metric.share ? 100 : 1) : 0;
    return { label, n: inGroup.length, value };
  }).filter((r) => r.n);
  const show = (v) => (metric.share ? `${Math.round(v)}%` : metric.count ? v.toLocaleString() : v.toFixed(1));
  const top = rows.reduce((x, y) => (y.value > x.value ? y : x));
  const low = rows.reduce((x, y) => (y.value < x.value ? y : x));
  const max = top.value || 1;

  const parts = [top.value === low.value
    ? (rows.length > 1 ? `It is the same for every group, at ${show(top.value)}.` : `Every account here is in one group, at ${show(top.value)}.`)
    : `Highest for <b>${esc(top.label)}</b> at ${show(top.value)}, lowest for <b>${esc(low.label)}</b> at ${show(low.value)}.`];
  if (group.ordered && !metric.count && rows.length > 1) {
    const r = correlation(accounts.map((a) => group.list.indexOf(group.of(a))), accounts.map((a) => Number(metric.of(a))));
    if (r !== null) {
      parts.push(`${Math.abs(r) < 0.1 ? 'There is no clear link' : `There is a ${strength(r)} ${r > 0 ? 'positive' : 'negative'} link`} between the two (correlation ${r.toFixed(2).replace('-', '−')}).`);
    }
  }
  if (!metric.count && [top, low].some((r) => r.n < 10) && top.value !== low.value) parts.push('Some groups have fewer than 10 accounts, so keep that in mind when reading those.');

  return {
    html: `
      <h3>${titleCase(`${metric.name} by ${group.name}`)}</h3>
      <p>${parts.join(' ')}</p>
      <table class="an-table">
        <thead><tr><th scope="col">${group.name[0].toUpperCase()}${group.name.slice(1)}</th><th scope="col"><span class="sr">Chart</span></th><th scope="col">${metric.count ? 'Accounts' : metric.share ? 'Share' : 'Average'}</th>${metric.count ? '' : '<th scope="col">Accounts</th>'}</tr></thead>
        <tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th><td class="an-bar"><i style="width:${(r.value / max) * 100}%"></i></td><td>${show(r.value)}</td>${metric.count ? '' : `<td>${r.n}</td>`}</tr>`).join('')}</tbody>
      </table>
      <p class="an-from">From ${accounts.length.toLocaleString()} account${accounts.length === 1 ? '' : 's'} ${from}. Sample data.</p>`,
  };
}

// The box, also used above Customers in Revenue Operations (revenue-ops/js/customer-analytics.js).
// ui.chat is the conversation, ui.draft what is typed but not sent.
export function analyticsBox(ui, examples = EXAMPLES) {
  return `
    <section class="an" aria-labelledby="an-title">
      <div class="an-head"><h2 class="h2" id="an-title">Pull Analytics</h2>${ui.chat.length ? '<button class="link-btn" type="button" data-an-clear>Clear</button>' : ''}</div>
      <div class="an-log" role="log" aria-label="Answers" tabindex="${ui.chat.length ? 0 : -1}">
        ${ui.chat.map((c) => `<p class="an-q">${esc(c.q)}</p><div class="an-a">${c.html}</div>`).join('')}
      </div>
      <form class="an-form">
        <textarea rows="2" maxlength="300" aria-label="What to pull analytics on" placeholder="Pull analytics that are correlated to…">${esc(ui.draft)}</textarea>
        <button class="btn dark" type="submit">Pull</button>
      </form>
      <div class="an-examples"><span>Examples:</span>${examples.map((x) => `<button type="button" data-an-example>${x}</button>`).join('')}</div>
    </section>`;
}

// accounts are the ones to answer from, and from says which those are. reply answers in another way.
export function bindAnalytics(el, ui, { accounts, from, redraw, reply = (q) => answer(q, accounts, from) }) {
  const box = el.querySelector('.an');
  const input = box.querySelector('textarea');
  const log = box.querySelector('.an-log');
  log.scrollTop = log.scrollHeight;
  const ask = (text) => {
    const q = text.trim();
    if (!q) { input.focus(); return; }
    ui.chat.push({ q, ...reply(q) });
    ui.draft = '';
    redraw();
    el.querySelector('.an textarea').focus({ preventScroll: true });
  };
  input.addEventListener('input', () => { ui.draft = input.value; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  box.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  box.querySelectorAll('[data-an-example]').forEach((b) => b.addEventListener('click', () => ask(b.textContent)));
  box.querySelector('[data-an-clear]')?.addEventListener('click', () => { ui.chat = []; redraw(); el.querySelector('.an textarea').focus(); });
}
