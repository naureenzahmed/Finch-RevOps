// Three sections of Activity Mapping by Cases that share one period and one set of filters: Metrics,
// Timeline metrics, and the Cases spreadsheet with every case as a row. The period picker (30/90/180/360
// days, YTD or From/To dates) and the multi-select filters are in both Metrics and Cases, since the two
// are far apart on the page, and a change in one shows in the other.

import { RECORDS, DIMENSIONS, SETTLED_STAGES, MOST_CASES, TIMELINE } from './cases-data.js';
import { bindDateRange, presetRange, rangeLabel } from './date-range.js';
import { downloadCsv } from '../../js/shared.js';
import { titleCase } from '../../js/titleCase.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => (v == null ? '' : `$${Math.round(v).toLocaleString('en-US')}`);
const short = (v) => (v == null ? 'N/A' : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}k` : `$${Math.round(v)}`);
// The closest deadline can already have passed.
const closestText = (d) => (d < 0 ? ` · the most overdue deadline passed ${num(-d)} day${d === -1 ? '' : 's'} ago` : ` · closest deadline in ${num(d)} day${d === 1 ? '' : 's'}`);
const num = (v, d = 0) => (v == null || Number.isNaN(v) ? 'N/A' : v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }));
const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const dateFmt = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// Filters: every grouping field except the month (the period covers that).
const FILTER_FIELDS = Object.keys(DIMENSIONS).filter((f) => f !== 'month');

const COLUMNS = [
  ['id', 'Case ID', 'text'], ['opened', 'Opened', 'date'],
  ['injuryDate', 'Injury date', 'date'],
  ['practiceGroup', 'Practice group', 'text'], ['caseType', 'Case type', 'text'],
  ['injuryType', 'Injury type', 'text'], ['injury', 'Injury', 'text'], ['valueTier', 'Tier', 'text'],
  ['clarity', 'Liability clarity', 'text'], ['coverage', 'Coverage', 'text'], ['stage', 'Stage', 'text'],
  ['solDate', 'SOL deadline', 'date'], ['solDays', 'Days to SOL', 'sol'], ['solStatus', 'SOL status', 'text'],
  ['role', 'Handled by', 'text'], ['caseManager', 'Case team lead', 'text'], ['department', 'Department', 'text'],
  ['theory', 'Theory of liability', 'text'], ['liabilityBasis', 'Liability basis', 'text'],
  ['duty', 'Duty', 'text'], ['breach', 'Breach', 'text'], ['causation', 'Causation', 'text'], ['damagesProof', 'Damages (proof)', 'text'], ['defendant', 'Defendant', 'text'], ['procedure', 'Procedure', 'text'],
  ['claim', 'Claim type', 'text'], ['court', 'Court', 'text'], ['state', 'State', 'text'], ['source', 'Marketing source', 'text'],
  ['medicals', 'Medical bills', 'money'], ['lostIncome', 'Lost income', 'money'], ['futureEarnings', 'Lost future earnings', 'money'],
  ['painSuffering', 'Pain and suffering', 'money'], ['enjoyment', 'Loss of enjoyment', 'money'], ['familyImpact', 'Impact on family', 'money'], ['value', 'Expected value', 'money'], ['settlement', 'Settlement', 'money'],
  ['fee', 'Fee', 'money'], ['marketingCost', 'Marketing cost', 'money'], ['daysOpen', 'Days open', 'num'],
  ['daysToDemand', 'Intake → demand (days)', 'num'], ['ytdToDemand', 'YTD intake → demand (days)', 'num'], ['daysToSettle', 'Demand → settlement (days)', 'num'],
  ['touchpoints', 'Touchpoints', 'num'], ['responseHours', 'Avg response (hrs)', 'num1'],
  ['solRule', 'SOL rule (sample)', 'text'],
];

// ---------- Metrics (right-hand panel) ----------

const isSettled = (c) => SETTLED_STAGES.includes(c.stage);
const isOpenPreLit = (c) => c.department === 'Pre-litigation' && !isSettled(c);

function rowsHtml(rows, cols = 2) {
  return `<table class="mt-table"><tbody>${rows.map((r) => `<tr>${r.slice(0, cols + 1).map((c, i) => `<${i ? 'td' : 'th'} scope="${i ? '' : 'row'}"${i ? ' class="num"' : ''}>${c}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table>`;
}

// Pick a column and see how many cases there are of each value in it. Dates are counted by month, or by
// year when they cover more than a year of months. Columns with amounts show the average and the range.
const TOP = 10;
const PICKABLE = COLUMNS.filter(([k]) => k !== 'id');

function columnHtml(recs) {
  const [key, label, type] = COLUMNS.find(([k]) => k === state.column);
  const picker = `
    <label class="mt-pick"><span>Column</span>
      <select data-column>${PICKABLE.map(([k, l]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    </label>`;
  const values = recs.map((c) => c[key]).filter((v) => v != null && v !== '');
  const blank = recs.length - values.length;
  const foot = blank ? `<p class="mt-sub">${blank.toLocaleString('en-US')} ${blank === 1 ? 'case has' : 'cases have'} nothing in this column yet or no longer ${blank === 1 ? 'needs' : 'need'} it.</p>` : '';
  if (!values.length) return `${picker}<p class="mt-none">There is nothing to show for ${esc(label)} in this view.</p>`;

  if (type !== 'text' && type !== 'date') {
    const show = (v) => (type === 'money' ? money(v) : num(v, type === 'num1' ? 1 : 0));
    const sorted = [...values].sort((a, b) => a - b);
    const mid = sorted.length / 2;
    const median = sorted.length % 2 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2;
    const rows = [['Average', show(avg(sorted))], ['Median', show(median)], ['Lowest', show(sorted[0])], ['Highest', show(sorted[sorted.length - 1])]];
    if (type === 'money') rows.push(['Total', show(sorted.reduce((a, b) => a + b, 0))]);
    rows.push(['Cases counted', sorted.length.toLocaleString('en-US')]);
    return `${picker}${rowsHtml(rows, 1)}${foot}`;
  }

  const counts = new Map();
  const add = (name, at) => { const x = counts.get(name) || { name, at, n: 0 }; x.n += 1; counts.set(name, x); };
  if (type === 'date') {
    const month = (d) => d.getFullYear() * 12 + d.getMonth();
    const byYear = new Set(values.map(month)).size > 12;
    for (const d of values) add(byYear ? String(d.getFullYear()) : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }), byYear ? d.getFullYear() : month(d));
  } else for (const v of values) add(v, 0);
  const list = [...counts.values()].sort((a, b) => a.at - b.at || b.n - a.n || a.name.localeCompare(b.name));
  const max = Math.max(...list.map((x) => x.n));
  const shown = state.columnAll ? list : list.slice(0, TOP);
  return `${picker}
    <ul class="mt-bars mt-each">${shown.map((x) => `<li><span title="${esc(x.name)}">${esc(x.name)}</span><span class="mt-bar"><i style="width:${(x.n / max) * 100}%"></i></span><b>${x.n.toLocaleString('en-US')} <small>${num((x.n / values.length) * 100, x.n / values.length < 0.1 ? 1 : 0)}%</small></b></li>`).join('')}</ul>
    ${list.length > TOP ? `<button type="button" class="pv-link mt-all" data-column-all>${state.columnAll ? 'Show fewer' : `Show all ${list.length}`}</button>` : ''}${foot}`;
}

// How long each step takes between intake and settlement, in order. It only uses settled cases, since they
// have been through every step, so the steps add up to the whole timeline. The period is left out for the
// same reason: hardly any cases opened in the last few months have settled, and those are the quickest ones.
const STEP_NAMES = {
  intake: ['Intake', 'Sign-up to opening the file'],
  treatment: ['Treatment', 'While the client is being treated'],
  records: ['Getting medical records', 'Records request to all records received'],
  demand: ['Preparing the demand', 'Records received to demand sent'],
  carrier: ['Carrier response', 'Demand sent to the first offer'],
  negotiation: ['Negotiation', 'First offer to an agreed settlement'],
};

function timelineHtml() {
  const list = RECORDS.filter((c) => c.timeline && matchesFilters(c));
  if (!list.length) return '<p class="mt-none">No settled cases match these filters, so there is no full timeline to show yet.</p>';
  const steps = TIMELINE.map(({ key, part }) => {
    const days = Math.round(avg(list.map((c) => c.timeline[key].days))); // whole days, so the totals add up on screen
    return { key, part, days, touchpoints: avg(list.map((c) => c.timeline[key].touchpoints)) };
  });
  const total = steps.reduce((n, s) => n + s.days, 0);
  const slowest = steps.reduce((a, b) => (b.days > a.days ? b : a));
  const fast = list.filter((c) => c.responseHours <= 24).length / list.length;
  const phase = (part, title) => {
    const own = steps.filter((s) => s.part === part);
    return `
      <div class="tl-phase">
        <p class="tl-head"><span>${title}</span><b>${num(own.reduce((n, s) => n + s.days, 0))} days</b></p>
        <ol class="tl-steps" start="${steps.indexOf(own[0]) + 1}">${own.map((s) => `
          <li class="${s === slowest ? 'full' : ''}">
            <span class="tl-dot" aria-hidden="true">${steps.indexOf(s) + 1}</span>
            <div>
              <p class="tl-name">${STEP_NAMES[s.key][0]}</p>
              <p class="tl-days">${num(s.days)}<small> days</small></p>
              <p class="tl-note">${num(s.touchpoints, 1)} touchpoints</p>
              <p class="tl-note">${STEP_NAMES[s.key][1]}</p>
            </div>
          </li>`).join('')}
        </ol>
      </div>`;
  };
  const stat = (value, unit, label) => `<div><p class="mt-big">${value}${unit ? `<small> ${unit}</small>` : ''}</p><p class="mt-sub">${label}</p></div>`;
  return `
    <div class="tl-stats">
      ${stat(num(total), 'days', 'Intake to settlement')}
      ${stat(num(avg(list.map((c) => c.touchpoints)), 1), '', 'Touchpoints per case')}
      ${stat(num(avg(list.map((c) => c.responseHours)), 1), 'hrs', 'Average response time')}
      ${stat(`${num(fast * 100)}%`, '', 'Clients answered within 24 hours')}
    </div>
    <p class="tl-longest">${STEP_NAMES[slowest.key][0]} takes the longest, at ${num((slowest.days / total) * 100)}% of the timeline.</p>
    <div class="tl-bar" aria-hidden="true">${steps.map((s) => `<i class="${s.part === 'daysToSettle' ? 'late' : ''}" style="flex-grow:${s.days}" title="${STEP_NAMES[s.key][0]}: ${num(s.days)} days">${steps.indexOf(s) + 1}</i>`).join('')}</div>
    <div class="tl-flow">
      ${phase('daysToDemand', 'Intake to demand')}
      ${phase('daysToSettle', 'Demand to settlement')}
      <div class="tl-phase">
        <p class="tl-head"><span>Settled</span></p>
        <div class="tl-steps tl-done"><div class="full"><span class="tl-dot" aria-hidden="true">✓</span><div><p class="tl-name">Signed release requested</p></div></div></div>
      </div>
    </div>
    <p class="mt-sub">Averages from the ${list.length.toLocaleString('en-US')} settled case${list.length === 1 ? '' : 's'} from the last two years that match the filters above. The period doesn’t apply here, since most newer cases haven’t been through every step yet.</p>`;
}

const METRICS = [
  ['sol', 'Statute of limitations', (recs) => {
    const open = recs.filter((c) => c.solDays != null);
    const past = open.filter((c) => c.solDays < 0);
    const u30 = open.filter((c) => c.solDays >= 0 && c.solDays < 30);
    const u90 = open.filter((c) => c.solDays >= 0 && c.solDays < 90);
    const by = {};
    for (const c of [...u90, ...past]) by[c.caseManager] = (by[c.caseManager] || 0) + 1;
    const list = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...list.map(([, n]) => n));
    return `
      <div class="mt-trio">
        <div class="${past.length ? 'sol-past' : ''}"><p class="mt-big">${past.length}</p><p class="mt-sub">Past due</p></div>
        <div class="${u30.length ? 'sol-30' : ''}"><p class="mt-big">${u30.length}</p><p class="mt-sub">Under 30 days</p></div>
        <div class="${u90.length ? 'sol-90' : ''}"><p class="mt-big">${u90.length}</p><p class="mt-sub">Under 90 days</p></div>
      </div>
      <p class="mt-sub">Open files not yet settled · ${open.length} in view${open.length ? closestText(Math.min(...open.map((c) => c.solDays))) : ''}</p>
      ${list.length ? `<p class="mt-sub mt-sublabel">Under 90 days or past due, by case team lead</p><ul class="mt-bars">${list.map(([m, n]) => `<li><span>${esc(m)}</span><span class="mt-bar"><i class="hot" style="width:${(n / max) * 100}%"></i></span><b>${n}</b></li>`).join('')}</ul>` : ''}
      <p class="mt-sub">Simplified sample rules by state and claim. Real deadlines have exceptions (minors, discovery rule, tolling) and need to be checked by an attorney.</p>`;
  }],
  ['column', 'Analytics by column', columnHtml],
  ['caseload', 'Cases per case manager', () => {
    // Everyone's whole caseload, so the period doesn't apply. The size of each team comes from all of its
    // open cases, so filtering to some of them doesn't change how many people are on it.
    const open = RECORDS.filter(isOpenPreLit);
    const list = DIMENSIONS.caseManager.order.map((m) => {
      const files = open.filter((c) => c.caseManager === m);
      return [m, files.filter(matchesFilters).length, Math.ceil(files.length / MOST_CASES)];
    }).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
    const sum = (k) => list.reduce((s, row) => s + row[k], 0);
    return `
      <p class="mt-big">${num(list.length ? sum(1) / sum(2) : 0)}<small> open pre-lit cases per case manager</small></p>
      ${list.length ? `<table class="mt-table mt-para">
        <thead><tr><th scope="col">Case team lead</th><th scope="col">Case managers</th><th scope="col">Open cases</th><th scope="col">Cases each</th></tr></thead>
        <tbody>${[...list, ['Total', sum(1), sum(2)]].map(([m, n, people]) => `<tr><th scope="row">${esc(m)}</th><td class="num">${num(people)}</td><td class="num">${num(n)}</td><td class="num"><b>${num(n / people)}</b></td></tr>`).join('')}</tbody>
      </table>` : '<p class="mt-none">No open pre-lit cases.</p>'}
      <p class="mt-sub">Every open case before litigation, whatever period is picked above. Each lead has a team of case managers, with at most ${MOST_CASES} open cases each.</p>`;
  }],
  ['source', 'Fee and cost per case by marketing source', () => {
    // Cases take months to settle, so the period doesn't apply here either: new cases have no fee yet.
    const all = RECORDS.filter(matchesFilters);
    const rows = DIMENSIONS.source.order.map((s) => {
      const list = all.filter((c) => c.source === s);
      if (!list.length) return null;
      const done = list.filter(isSettled);
      const cost = list.reduce((a, c) => a + c.marketingCost, 0);
      return [esc(s), num(list.length), done.length ? short(done.reduce((a, c) => a + c.fee, 0) / done.length) : 'None yet', short(cost / list.length)];
    }).filter(Boolean);
    return `${rowsHtml([['', '<span class="mt-h">Cases</span>', '<span class="mt-h">Fee / settled case</span>', '<span class="mt-h">Cost / case</span>'], ...rows], 3)}
      <p class="mt-sub">Every case, whatever period is picked above. The fee is the law firm’s, and it is the average for the cases that have settled.</p>`;
  }],
];

// ---------- State ----------

const state = {
  range: presetRange('90'),
  filters: {},            // field -> array of chosen values (missing = all)
  sort: { key: 'opened', dir: -1 },
  metrics: METRICS.map(([k]) => k),
  column: 'caseType',     // the one picked in Analytics by column
  columnAll: false,       // whether it lists every value or the top ones
  limit: 300,             // rows drawn so far; more are added with "Show more"
};
const PAGE = 300;

const matchesFilters = (c) => FILTER_FIELDS.every((f) => !state.filters[f] || state.filters[f].includes(c[f]));

function visible() {
  const { from, to } = state.range;
  const rows = RECORDS.filter((c) => c.opened >= from && c.opened <= to && matchesFilters(c));
  const { key, dir } = state.sort;
  const order = DIMENSIONS[key]?.order;
  return rows.sort((a, b) => {
    const x = a[key]; const y = b[key];
    if (x == null && y == null) return 0;
    if (x == null) return 1;   // blanks last
    if (y == null) return -1;
    const c = order ? order.indexOf(x) - order.indexOf(y) : x < y ? -1 : x > y ? 1 : 0;
    return c * dir;
  });
}

// ---------- Rendering ----------

function filterLabel(f) {
  const sel = state.filters[f];
  return sel ? `${sel.length} of ${DIMENSIONS[f].order.length}` : 'All';
}

function multiSelectHtml(id, label, options, chosen, countText) {
  return `
    <div class="ms" data-ms="${id}">
      <button type="button" class="ms-btn${chosen ? ' on' : ''}" aria-haspopup="listbox" aria-expanded="false">
        <span class="ms-label">${esc(label)}</span><span class="ms-count">${esc(countText)}</span>
      </button>
      <div class="ms-pop" hidden>
        ${options.length > 8 ? `<input type="search" class="ms-search" placeholder="Search ${esc(label.toLowerCase())}…" aria-label="Search ${esc(label)}" />` : ''}
        <div class="ms-actions"><button type="button" class="pv-link" data-ms-all>Select all</button><button type="button" class="pv-link" data-ms-none>Clear</button></div>
        <div class="ms-list" role="listbox" aria-multiselectable="true" aria-label="${esc(label)}">
          ${options.map(([v, text]) => `<label class="ms-opt"><input type="checkbox" value="${esc(v)}" ${!chosen || chosen.includes(v) ? 'checked' : ''} /> <span>${esc(text)}</span></label>`).join('')}
        </div>
      </div>
    </div>`;
}

function filtersHtml() {
  const active = FILTER_FIELDS.filter((f) => state.filters[f]).length;
  return `
    ${FILTER_FIELDS.map((f) => multiSelectHtml(f, DIMENSIONS[f].label, DIMENSIONS[f].order.map((v) => [v, v]), state.filters[f], filterLabel(f))).join('')}
    ${active ? `<button type="button" class="btn btn-small sh-clear">Clear ${active} filter${active > 1 ? 's' : ''}</button>` : ''}`;
}

function cell(c, [key, , type]) {
  const v = c[key];
  if (type === 'date') return `<td class="nowrap">${dateFmt(v)}</td>`;
  if (type === 'money') return `<td class="num">${money(v)}</td>`;
  if (type === 'num') return `<td class="num">${v == null ? '' : num(v)}</td>`;
  if (type === 'sol') {
    if (v == null) return '<td class="num sh-muted">Met</td>';
    const cls = v < 0 ? ' sol-past' : v < 30 ? ' sol-30' : v < 90 ? ' sol-90' : '';
    return `<td class="num${cls}">${num(v)}</td>`;
  }
  if (type === 'num1') return `<td class="num">${v == null ? '' : num(v, 1)}</td>`;
  return `<td>${esc(v)}</td>`;
}

function sheetHtml(rows) {
  const { key, dir } = state.sort;
  const head = COLUMNS.map(([k, label, type]) => {
    const sorted = k === key;
    const aria = sorted ? (dir === 1 ? 'ascending' : 'descending') : 'none';
    return `<th scope="col" aria-sort="${aria}" class="${type !== 'text' && type !== 'date' ? 'num' : ''}${k === 'id' ? ' sh-sticky' : ''}"><button type="button" data-sort="${k}">${esc(label)}<span class="sh-arrow" aria-hidden="true">${sorted ? (dir === 1 ? '▲' : '▼') : '↕'}</span></button></th>`;
  }).join('');
  const body = rows.slice(0, state.limit).map((c, i) => `<tr><td class="sh-rownum" aria-hidden="true">${i + 1}</td>${COLUMNS.map((col) => (col[0] === 'id' ? `<th scope="row" class="sh-sticky">${esc(c.id)}</th>` : cell(c, col))).join('')}</tr>`).join('');
  return `
    <table class="sh-table">
      <caption class="sr">Cases ${esc(rangeLabel(state.range))}, sorted by ${esc(COLUMNS.find((c) => c[0] === key)[1])}</caption>
      <thead><tr><th class="sh-rownum sh-corner" aria-hidden="true"></th>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table>
    ${rows.length ? '' : '<p class="sh-empty">No cases match this period and these filters.</p>'}
    ${rows.length > state.limit ? `<div class="sh-more"><span>Showing ${state.limit.toLocaleString('en-US')} of ${rows.length.toLocaleString('en-US')} rows</span><button type="button" class="btn btn-small" data-more>Show ${Math.min(PAGE, rows.length - state.limit).toLocaleString('en-US')} more</button><button type="button" class="btn btn-small" data-all>Show all</button></div>` : ''}`;
}

function metricsHtml(rows) {
  const chosen = METRICS.filter(([k]) => state.metrics.includes(k));
  return `
    ${chosen.map(([k, title, fn]) => `<section class="mt-card" data-metric="${k}" aria-label="${esc(title)}"><h3>${titleCase(esc(title))}</h3><div class="mt-body">${fn(rows)}</div></section>`).join('') || '<p class="mt-none">Pick metrics with “Show”.</p>'}
    <p class="mt-foot">The period and filters above also apply to the Cases spreadsheet at the bottom of the page. Cases are counted by the date they were opened, so shorter periods will only show a few settlements.</p>`;
}

// ---------- Mount ----------

const controlsHtml = (label) => `
      <div class="sh-range"></div>
      <div class="sh-filters" role="group" aria-label="${label}"></div>`;

export function metricsView() {
  return `
    <section class="card mt-section" aria-labelledby="mt-title">
      <div class="card-head">
        <div>
          <h2 id="mt-title">Metrics</h2>
          <p class="sub mt-count" aria-live="polite"></p>
        </div>
        ${multiSelectHtml('__metrics', 'Show', METRICS.map(([k, t]) => [k, t]), state.metrics.length === METRICS.length ? null : state.metrics, `${state.metrics.length} of ${METRICS.length}`)}
      </div>
      ${controlsHtml('Filters for the metrics')}
      <div class="mt-panel"></div>
    </section>`;
}

export function timelineView() {
  return `
    <section class="card tl" aria-labelledby="tl-title">
      <div class="card-head">
        <div>
          <h2 id="tl-title">Timeline Metrics</h2>
          <p class="sub">How long each step takes, from intake to settlement</p>
        </div>
      </div>
      <div class="tl-body"></div>
    </section>`;
}

export function caseSheetView() {
  return `
    <section class="card sh-card" aria-labelledby="sh-title">
      <div class="card-head">
        <div>
          <h2 id="sh-title">Cases</h2>
          <p class="sub sh-sub"></p>
        </div>
        <button type="button" class="btn btn-small sh-csv">Download CSV</button>
      </div>
      ${controlsHtml('Filters for the spreadsheet')}
      <p class="sh-meta" aria-live="polite"></p>
      <div class="sh-scroll" tabindex="0" role="region" aria-label="Cases spreadsheet"></div>
      <p class="note">Sample data. These numbers are hypothetical.</p>
    </section>`;
}

export function bindCaseSheet(root) {
  const card = root.querySelector('.sh-card');
  if (!card) return;
  const metricsCard = root.querySelector('.mt-section');
  const cards = [metricsCard, card]; // the two with the period and filters
  const filterBars = cards.map((c) => c.querySelector('.sh-filters'));
  const scroll = card.querySelector('.sh-scroll');
  const panel = metricsCard.querySelector('.mt-panel');
  const count = metricsCard.querySelector('.mt-count');
  const timeline = root.querySelector('.tl-body');
  const meta = card.querySelector('.sh-meta');
  const sub = card.querySelector('.sh-sub');

  let changed = () => {}; // set by Cases by phase, which marks the phase the spreadsheet is showing

  const refresh = (keepLimit = false) => {
    if (!keepLimit) state.limit = PAGE;
    const rows = visible();
    sub.textContent = `Every case opened ${rangeLabel(state.range)}. Click a column to sort.`;
    meta.textContent = `${rows.length.toLocaleString('en-US')} cases · ${COLUMNS.length} columns${rows.length > state.limit ? ` · first ${state.limit.toLocaleString('en-US')} rows shown, the metrics and CSV use all of them` : ''}`;
    scroll.innerHTML = sheetHtml(rows);
    count.textContent = `${rows.length.toLocaleString('en-US')} cases opened ${rangeLabel(state.range)}`;
    panel.innerHTML = metricsHtml(rows);
    timeline.innerHTML = timelineHtml();
    changed();
  };
  const redrawColumn = (focus) => {
    const body = panel.querySelector('[data-metric="column"] .mt-body');
    body.innerHTML = columnHtml(visible());
    body.querySelector(focus)?.focus({ preventScroll: true });
  };
  // The one being used is left alone, so its open list stays open.
  const redrawFilters = (except) => filterBars.forEach((bar) => { if (bar !== except) bar.innerHTML = filtersHtml(); });

  const redrawRanges = cards.map((c, i) => bindDateRange(c.querySelector('.sh-range'), {
    get: () => state.range,
    set: (r) => { state.range = r; redrawRanges[1 - i](); refresh(); },
  }));

  // ----- Multi-select dropdowns (filters and the metric picker) -----
  const closeAll = (except) => cards.flatMap((c) => [...c.querySelectorAll('.ms')]).forEach((ms) => {
    if (ms === except) return;
    ms.querySelector('.ms-pop').hidden = true;
    ms.querySelector('.ms-btn').setAttribute('aria-expanded', 'false');
  });

  const applyMs = (ms) => {
    const id = ms.dataset.ms;
    const boxes = [...ms.querySelectorAll('.ms-opt input')];
    const chosen = boxes.filter((b) => b.checked).map((b) => b.value);
    const all = chosen.length === boxes.length;
    if (id === '__metrics') {
      state.metrics = chosen;
      ms.querySelector('.ms-count').textContent = `${chosen.length} of ${boxes.length}`;
      ms.querySelector('.ms-btn').classList.toggle('on', !all);
      panel.innerHTML = metricsHtml(visible());
      return;
    }
    if (all) delete state.filters[id]; else state.filters[id] = chosen;
    ms.querySelector('.ms-count').textContent = filterLabel(id);
    ms.querySelector('.ms-btn').classList.toggle('on', !all);
    const active = FILTER_FIELDS.filter((f) => state.filters[f]).length;
    const bar = ms.closest('.sh-filters');
    let clear = bar.querySelector('.sh-clear');
    if (active && !clear) { bar.insertAdjacentHTML('beforeend', '<button type="button" class="btn btn-small sh-clear"></button>'); clear = bar.querySelector('.sh-clear'); }
    if (clear) { if (active) clear.textContent = `Clear ${active} filter${active > 1 ? 's' : ''}`; else clear.remove(); }
    redrawFilters(bar);
    refresh();
  };

  const on = (type, fn) => cards.forEach((c) => c.addEventListener(type, fn));

  on('click', (e) => {
    const btn = e.target.closest('.ms-btn');
    if (btn) {
      const ms = btn.closest('.ms');
      const pop = ms.querySelector('.ms-pop');
      const opening = pop.hidden;
      closeAll(ms);
      pop.hidden = !opening;
      btn.setAttribute('aria-expanded', String(opening));
      if (opening) {
        // Keep the list inside the window.
        pop.style.transform = '';
        const r = pop.getBoundingClientRect();
        const vw = document.documentElement.clientWidth;
        // Rects are in zoomed pixels, the transform is not, so undo the site zoom.
        const scale = r.width / pop.offsetWidth || 1;
        const shift = r.right > vw - 8 ? vw - 8 - r.right : 0;
        pop.style.transform = `translateX(${Math.max(shift, 8 - r.left) / scale}px)`;
        (pop.querySelector('.ms-search') || pop.querySelector('input'))?.focus();
      }
      return;
    }
    const all = e.target.closest('[data-ms-all], [data-ms-none]');
    if (all) {
      const ms = all.closest('.ms');
      ms.querySelectorAll('.ms-opt input').forEach((b) => { if (!b.closest('.ms-opt').hidden) b.checked = all.hasAttribute('data-ms-all'); });
      applyMs(ms);
      return;
    }
    if (e.target.closest('.sh-clear')) { state.filters = {}; redrawFilters(); refresh(); return; }
    const sort = e.target.closest('[data-sort]');
    if (sort) {
      const k = sort.dataset.sort;
      state.sort = state.sort.key === k ? { key: k, dir: -state.sort.dir } : { key: k, dir: COLUMNS.find((c) => c[0] === k)[2] === 'text' ? 1 : -1 };
      refresh();
      card.querySelector(`[data-sort="${k}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-column-all]')) { state.columnAll = !state.columnAll; redrawColumn('[data-column-all]'); return; }
    if (e.target.closest('.sh-csv')) { saveCsv(); return; }
    if (e.target.closest('[data-more]')) { const top = scroll.scrollTop; state.limit += PAGE; refresh(true); scroll.scrollTop = top; return; }
    if (e.target.closest('[data-all]')) { const top = scroll.scrollTop; state.limit = Infinity; refresh(true); scroll.scrollTop = top; }
  });

  on('change', (e) => {
    if (e.target.matches('[data-column]')) { state.column = e.target.value; state.columnAll = false; redrawColumn('[data-column]'); return; }
    const ms = e.target.closest('.ms');
    if (ms && e.target.matches('.ms-opt input')) applyMs(ms);
  });

  on('input', (e) => {
    if (!e.target.matches('.ms-search')) return;
    const q = e.target.value.trim().toLowerCase();
    e.target.closest('.ms').querySelectorAll('.ms-opt').forEach((o) => { o.hidden = q && !o.textContent.toLowerCase().includes(q); });
  });

  on('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const ms = e.target.closest('.ms');
    if (ms && !ms.querySelector('.ms-pop').hidden) { e.stopPropagation(); closeAll(); ms.querySelector('.ms-btn').focus(); }
  });

  const outside = (e) => {
    if (!card.isConnected) { document.removeEventListener('mousedown', outside); return; }
    if (!e.target.closest('.ms')) closeAll();
  };
  document.addEventListener('mousedown', outside);

  function saveCsv() {
    const text = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v);
    downloadCsv(`cases-${new Date().toISOString().slice(0, 10)}.csv`, COLUMNS.map(([, l]) => l), visible().map((c) => COLUMNS.map(([k]) => text(c[k]))));
  }

  redrawFilters();
  refresh();

  return {
    stage: () => (state.filters.stage?.length === 1 ? state.filters.stage[0] : null),
    onChange: (fn) => { changed = fn; },
    // Shows every case at one stage, whenever it was opened, or goes back to the last 90 days with null.
    showStage(stage) {
      state.filters = stage ? { stage: [stage] } : {};
      state.range = stage ? { preset: null, from: RECORDS[RECORDS.length - 1].opened, to: presetRange('30').to } : presetRange('90');
      redrawRanges.forEach((redraw) => redraw());
      redrawFilters();
      refresh();
      if (stage) card.scrollIntoView({ block: 'start' }); // a jump, since it is a long way down the page
    },
  };
}
