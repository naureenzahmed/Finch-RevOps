import { ACCOUNTS, DEALS, DEAL_STAGES, INDUSTRY_NAMES, SIZES, STAGES, REPS, TODAY, committee } from './data.js';
import { STAGE_RANK } from './shared.js';
import { rng } from './rng.js';
import { companySample, stateName } from './companyPanel.js';
import { correlation, strength } from './analytics.js';
import { renderQualification } from './qualification.js';
import { whyHtml } from './why.js';

const DAYS = 30;

// One record per account. State and activities are the sample ones in the company panel, so both agree.
// Deals carry no value in the sample data, so open pipeline is made up from company size and deal stage.
let cache;
function records() {
  if (cache) return cache;
  const since = TODAY.getTime() - DAYS * 864e5;
  const pipeline = new Map();
  DEALS.filter((d) => d.pipeline === 'live').forEach((d) => {
    const a = ACCOUNTS.find((x) => x.name === d.name);
    const value = [20, 45, 90, 150, 260][SIZES.indexOf(a.size)] * (1 + DEAL_STAGES.indexOf(d.reached) * 0.15) * (0.6 + rng(`deal-${d.id}`)() * 0.8);
    pipeline.set(d.name, (pipeline.get(d.name) || 0) + Math.round(value) * 1000);
  });
  cache = ACCOUNTS.map((a) => {
    const { about, activities } = companySample(a.name);
    return {
      industry: a.industry,
      state: stateName(about.place),
      size: a.size,
      stage: a.stage,
      lead: a.owner,
      points: a.points,
      activities: activities.filter((x) => new Date(`${x.date}T12:00:00`).getTime() >= since).length,
      pipeline: pipeline.get(a.name) || 0,
      sizeRank: SIZES.indexOf(a.size),
      roles: committee(a).filter((r) => r.state !== 'gap').length,
      replied: Number(a.activity?.what === 'Replied to an email'),
      lost: Number(Boolean(a.history)),
    };
  });
  return cache;
}

/* ---------- Pivot table ---------- */
// order keeps a fixed sequence; without it the biggest group comes first.
const FIELDS = {
  industry: { label: 'Industry', values: INDUSTRY_NAMES },
  state: { label: 'State' },
  size: { label: 'Company size', values: SIZES, order: true },
  stage: { label: 'Stage', values: [...STAGES].sort((x, y) => STAGE_RANK[x] - STAGE_RANK[y]), order: true },
  lead: { label: 'GTM lead', values: REPS, order: true },
};
const sum = (list, key) => list.reduce((n, x) => n + x[key], 0);
const money = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : `$${Math.round(v / 1000)}k`);
const count = (v) => v.toLocaleString();
const MEASURES = {
  accounts: { label: 'Accounts', of: (list) => list.length, show: count },
  activities: { label: 'Activities', of: (list) => sum(list, 'activities'), show: count },
  pipeline: { label: 'Open pipeline', of: (list) => sum(list, 'pipeline'), show: (v) => (v ? money(v) : '$0') },
  points: { label: 'Average points', of: (list) => (list.length ? sum(list, 'points') / list.length : 0), show: (v) => v.toFixed(1) },
};
const SHADES = ['#ffffff', '#eef2f5', '#e1e8ee', '#d3dde6', '#c3d1dd'];

// cols is '' to show every measure side by side, or a field to split one measure by.
const ui = { rows: 'industry', cols: '', measure: 'activities' };

function groups(field, measure) {
  const all = records();
  const f = FIELDS[field];
  const list = (f.values || [...new Set(all.map((x) => x[field]))])
    .map((label) => ({ label, items: all.filter((x) => x[field] === label) })).filter((g) => g.items.length);
  return f.order ? list : list.sort((x, y) => measure.of(y.items) - measure.of(x.items));
}

function pivotTable() {
  const measure = MEASURES[ui.measure];
  const rows = groups(ui.rows, measure);
  const cols = ui.cols
    ? groups(ui.cols, measure).map((g) => ({ label: g.label, m: measure, pick: (items) => items.filter((x) => x[ui.cols] === g.label) }))
    : Object.values(MEASURES).map((m) => ({ label: m.label, m, pick: (items) => items }));
  const cells = rows.map((r) => cols.map((c) => { const items = c.pick(r.items); return { n: items.length, v: c.m.of(items) }; }));
  // Side by side measures are shaded within their own column; one measure is shaded across the table.
  const max = cols.map((_, i) => Math.max(...(ui.cols ? cells.flat() : cells.map((r) => r[i])).map((c) => c.v), 0) || 1);
  const shade = (v, i) => SHADES[v <= 0 ? 0 : Math.min(4, Math.ceil((v / max[i]) * 4))];
  const all = records();
  const total = (items) => (ui.cols ? `<td class="r pv-total">${measure.show(measure.of(items))}</td>` : '');
  return `
    <table class="data pv">
      <thead><tr><th scope="col">${FIELDS[ui.rows].label}</th>${cols.map((c) => `<th scope="col" class="r">${c.label}</th>`).join('')}${ui.cols ? '<th scope="col" class="r">Total</th>' : ''}</tr></thead>
      <tbody>${rows.map((r, y) => `
        <tr><th scope="row">${r.label}</th>${cells[y].map((c, i) => `<td class="r" style="background:${shade(c.v, i)}">${c.n ? cols[i].m.show(c.v) : '—'}</td>`).join('')}${total(r.items)}</tr>`).join('')}
      </tbody>
      <tfoot><tr><th scope="row">Total</th>${cols.map((c) => `<td class="r">${c.m.show(c.m.of(c.pick(all)))}</td>`).join('')}${total(all)}</tr></tfoot>
    </table>`;
}

/* ---------- Biggest correlations ---------- */
// name is used in "more points tend to have more activities".
const NUMBERS = {
  points: { title: 'Points', name: 'more points' },
  activities: { title: 'Activities', name: 'more activities' },
  pipeline: { title: 'Open pipeline', name: 'more open pipeline' },
  sizeRank: { title: 'Company size', name: 'more employees' },
  roles: { title: 'Buying Committee roles filled', name: 'more Buying Committee roles filled' },
  replied: { title: 'Email replies', name: 'more email replies' },
  lost: { title: 'Lost deals', name: 'more lost deals' },
};

function biggestCorrelations() {
  const all = records();
  const keys = Object.keys(NUMBERS);
  return keys.flatMap((x, i) => keys.slice(i + 1).map((y) => ({ x: NUMBERS[x], y: NUMBERS[y], r: correlation(all.map((a) => a[x]), all.map((a) => a[y])) || 0 })))
    .filter((c) => Math.abs(c.r) >= 0.1)
    .sort((p, q) => Math.abs(q.r) - Math.abs(p.r)).slice(0, 4);
}

function correlationsHtml() {
  const list = biggestCorrelations();
  const word = (r) => { const s = strength(r); return `${s[0].toUpperCase()}${s.slice(1)} ${r > 0 ? 'positive' : 'negative'}`; };
  return `
    <h2 class="h2 q-h">Biggest correlations</h2>
    <p class="section-desc">The closest links between any two numbers across all ${count(records().length)} accounts. 1 means they always rise together, and 0 means there is no link. A link does not mean that one causes the other.</p>
    ${list.length ? `<div class="cr-grid">${list.map((c) => `
      <article class="cr-card">
        <h3>${c.x.title} and ${c.y.title[0].toLowerCase()}${c.y.title.slice(1)}</h3>
        <b>${c.r.toFixed(2).replace('-', '−')}</b><span>${word(c.r)} link</span>
        <div class="cr-bar" aria-hidden="true"><i style="width:${Math.abs(c.r) * 100}%"></i></div>
        <p>Accounts with ${c.x.name} tend to have ${c.r > 0 ? c.y.name : c.y.name.replace('more', c.y === NUMBERS.pipeline ? 'less' : 'fewer')}.</p>
      </article>`).join('')}</div>` : '<div class="empty-box">No two numbers are clearly linked.</div>'}`;
}

/* ---------- The page ---------- */
// The pivot table and correlations, with Qualification below them. Each part redraws on its own.
export function renderMatrix(el, { search }) {
  el.innerHTML = `
    <h1>Activity Mapping</h1>
    ${whyHtml('matrix')}
    <div class="pv-box"></div>
    ${correlationsHtml()}
    <section class="mx-qual" aria-label="Qualification"></section>`;
  drawPivot(el.querySelector('.pv-box'));
  renderQualification(el.querySelector('.mx-qual'), { search });
}

function drawPivot(el) {
  const sel = (key, label, options) => `
    <label><span class="mx-label">${label}</span>
      <select class="select small-sq" data-pv="${key}">${options.map(([v, l, off]) => `<option value="${v}" ${ui[key] === v ? 'selected' : ''} ${off ? 'disabled' : ''}>${l}</option>`).join('')}</select></label>`;
  const fields = Object.entries(FIELDS).map(([k, f]) => [k, f.label]);
  el.innerHTML = `
    <div class="mx-controls">
      ${sel('rows', 'Rows', fields)}
      ${sel('cols', 'Columns', [['', 'All measures'], ...fields.map(([k, l]) => [k, l, k === ui.rows])])}
      ${ui.cols ? sel('measure', 'Values', Object.entries(MEASURES).map(([k, m]) => [k, m.label])) : ''}
    </div>
    <div class="table-wrap">${pivotTable()}</div>
    <p class="mx-foot">Activities are from the last ${DAYS} days. Darker cells are higher. Sample data.</p>`;
  el.querySelectorAll('[data-pv]').forEach((s) => s.addEventListener('change', () => {
    const { pv } = s.dataset;
    ui[pv] = s.value;
    if (ui.cols === ui.rows) ui.cols = '';
    drawPivot(el);
    el.querySelector(`[data-pv="${pv}"]`).focus();
  }));
}
