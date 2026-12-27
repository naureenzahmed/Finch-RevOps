// Pivot table at the top of Activity Mapping in Revenue Operations and Sales Operations, laid out like
// Excel: a fields panel on the left (Filters, Columns, Rows, Values) and the
// table on the right. Fields can be dragged between areas or set from the
// menus. The layout you pick is remembered in this browser.
import { RECORDS, DIMENSIONS, MEASURES } from './cases-data.js';
import { titleCase } from '../../js/titleCase.js';

const MAX = { rows: 2, cols: 1 };
const AGG_LABEL = { count: 'Count', sum: 'Sum', average: 'Average', min: 'Min', max: 'Max' };
const SHOW_AS = {
  value: 'No calculation',
  pctTotal: '% of grand total',
  pctRow: '% of row total',
  pctCol: '% of column total',
  lift: 'Correlation: vs. chance (×)',
};

const DEFAULTS = {
  filterFields: [],
  filters: {},                 // field -> selected values (missing = all)
  rows: [],
  cols: [],
  showAs: 'value',
  sort: 'label',
  totals: true,
  heat: true,
  collapsed: [],
  openFilter: null,
  panelOpen: true,
};

// Pairs that are tied together by how the fields are defined (one is a
// sub-group or a direct consequence of the other), so a high score says
// nothing new. They stay in the map but are marked and left out of the list.
export const BY_DEFINITION = new Set(['caseType|practiceGroup', 'injury|injuryType', 'stage|solStatus']);

// Cramér's V: how strongly two fields go together across the cases in view.
// 0 = knowing one tells you nothing about the other, 1 = it tells you exactly.
export function cramersV(recs, a, b) {
  const n = recs.length;
  if (n < 2) return null;
  const ra = new Map(); const cb = new Map(); const cell = new Map();
  for (const r of recs) {
    ra.set(r[a], (ra.get(r[a]) || 0) + 1);
    cb.set(r[b], (cb.get(r[b]) || 0) + 1);
    const k = `${r[a]}\u0001${r[b]}`;
    cell.set(k, (cell.get(k) || 0) + 1);
  }
  if (ra.size < 2 || cb.size < 2) return null;
  let chi = 0;
  for (const [x, nx] of ra) {
    for (const [y, ny] of cb) {
      const e = (nx * ny) / n;
      const o = cell.get(`${x}\u0001${y}`) || 0;
      chi += ((o - e) ** 2) / e;
    }
  }
  // Bias-corrected (Bergsma), so fields with many values don't look stronger than they are.
  const r = ra.size; const k = cb.size;
  const phi2 = Math.max(0, chi / n - ((k - 1) * (r - 1)) / (n - 1));
  const rc = r - ((r - 1) ** 2) / (n - 1);
  const kc = k - ((k - 1) ** 2) / (n - 1);
  const d = Math.min(kc - 1, rc - 1);
  return d > 0 ? Math.min(1, Math.sqrt(phi2 / d)) : null;
}

export const strengthOf = (v) => (v == null ? 'not enough data' : v >= 0.5 ? 'very strong' : v >= 0.3 ? 'strong' : v >= 0.2 ? 'moderate' : v >= 0.1 ? 'weak' : 'none');

// Makes one pivot table. Each page has its own records (a function), fields, values and starting layout.
// totalsChoice: false drops the Grand totals checkbox, and the totals always show.
// toolbar is shown above the table ({ view, bind(card, redraw) }); recordsKey changes whenever it changes the records.
// Fields and values can have a section, the heading they are listed under, and within, which indents a field under the one before.
// topNote is shown under the Strongest relationships heading.
// noun is what one record is, linkedExample a pair of fields tied together by definition.
export function createPivot({ storeKey: STORE_KEY, records, dimensions: DIMENSIONS, measures: MEASURES, start, noun, intro, note, topNote = '', linkedExample, linked = BY_DEFINITION, toolbar = null, recordsKey = () => '', totalsChoice = true, title = 'Pivot table', fieldsTitle = 'PivotTable fields' }) {
  const DEFAULT = { ...DEFAULTS, ...start };
  let state = load();

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!s || typeof s !== 'object') return structuredClone(DEFAULT);
      const dims = (a) => (Array.isArray(a) ? a.filter((f) => DIMENSIONS[f]) : []);
      const merged = { ...structuredClone(DEFAULT), ...s };
      merged.rows = dims(merged.rows).slice(0, MAX.rows);
      merged.cols = dims(merged.cols).slice(0, MAX.cols);
      merged.filterFields = dims(merged.filterFields);
      // Forget saved filter choices that no longer exist, such as a renamed stage.
      merged.filters = Object.fromEntries(Object.entries(merged.filters || {}).filter(([f, v]) => DIMENSIONS[f] && Array.isArray(v) && v.every((x) => DIMENSIONS[f].order.includes(x))));
      if (!MEASURES[merged.value?.measure] || !MEASURES[merged.value.measure].aggs.includes(merged.value.agg)) merged.value = { ...DEFAULT.value };
      if (!SHOW_AS[merged.showAs]) merged.showAs = 'value';
      merged.openFilter = null;
      if (!totalsChoice) merged.totals = true;
      return merged;
    } catch { return structuredClone(DEFAULT); }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* storage off: layout lasts this visit only */ }
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const orderOf = (field) => DIMENSIONS[field].order;
  const usedDims = () => [...state.filterFields, ...state.cols, ...state.rows];
  const zoneOf = (field) => (state.rows.includes(field) ? 'rows' : state.cols.includes(field) ? 'cols' : state.filterFields.includes(field) ? 'filters' : null);
  const valueName = () => (MEASURES[state.value.measure].plain ? MEASURES[state.value.measure].label : `${AGG_LABEL[state.value.agg]} of ${MEASURES[state.value.measure].label}`);
  const pctAllowed = () => ['count', 'sum'].includes(state.value.agg);
  const liftAllowed = () => pctAllowed() && state.cols.length > 0 && state.rows.length > 0;

  // ---------- Correlation ----------

  const filteredRecs = () => records().filter((r) => state.filterFields.every((f) => !state.filters[f] || state.filters[f].includes(r[f])));

  const byDefinition = (a, b) => linked.has(`${a}|${b}`) || linked.has(`${b}|${a}`);

  const strength = (v, a, b) => (a && byDefinition(a, b) ? 'linked by definition' : strengthOf(v));

  let matrixCache = { key: null, fields: [], v: {} };
  function correlationMatrix() {
    const key = JSON.stringify([state.filterFields, state.filters, recordsKey()]);
    if (matrixCache.key === key) return matrixCache;
    const recs = filteredRecs();
    const fields = Object.keys(DIMENSIONS);
    const v = {};
    for (let i = 0; i < fields.length; i++) {
      for (let j = i + 1; j < fields.length; j++) {
        v[`${fields[i]}|${fields[j]}`] = v[`${fields[j]}|${fields[i]}`] = cramersV(recs, fields[i], fields[j]);
      }
    }
    matrixCache = { key, fields, v, n: recs.length };
    return matrixCache;
  }

  // Finch blue for strength, one hue light to dark.
  const vColor = (v) => (v == null ? 'transparent' : `rgba(62, 54, 238, ${(0.06 + 0.84 * v).toFixed(3)})`);
  // Lift: blue when more common than chance, red when less, white at 1×.
  function liftColor(x) {
    if (x == null || !Number.isFinite(x)) return '';
    const t = Math.max(-1, Math.min(1, Math.log2(Math.max(x, 0.01)) / 2));
    if (Math.abs(t) < 0.06) return '';
    return t > 0 ? `rgba(62, 54, 238, ${(0.08 + 0.5 * t).toFixed(3)})` : `rgba(112, 112, 140, ${(0.08 + 0.5 * -t).toFixed(3)})`;
  }

  function correlationHtml() {
    const { fields, v, n } = correlationMatrix();
    const pairs = [];
    for (let i = 0; i < fields.length; i++) for (let j = i + 1; j < fields.length; j++) pairs.push([fields[i], fields[j], v[`${fields[i]}|${fields[j]}`]]);
    const top = pairs.filter(([a, b, x]) => x != null && x >= 0.1 && !byDefinition(a, b)).sort((a, b) => b[2] - a[2]).slice(0, 8);
    const label = (f) => DIMENSIONS[f].label;
    const current = state.rows[0] && state.cols[0] ? `${state.rows[0]}|${state.cols[0]}` : null;
    return `
      <section class="pv-corr" aria-labelledby="pv-corr-title">
        <div class="pv-corr-head">
          <div>
            <h3 id="pv-corr-title">Correlation Between Fields</h3>
            <p class="pv-hint">How strongly each pair of fields goes together across the ${n.toLocaleString('en-US')} ${noun} in view (on a scale where 0 means unrelated and 1 means one tells you the other). Filters apply. Click a pair to open it in the table above.</p>
          </div>
          <div class="pv-legend" aria-hidden="true"><span>0</span><i class="pv-legend-v"></i><span>1</span></div>
        </div>
        <div class="pv-corr-body">
          <div class="pv-top">
            <h4>Strongest Relationships${topNote ? '<span aria-hidden="true">*</span>' : ''}</h4>
            ${topNote ? `<p class="pv-hint pv-topnote">* ${topNote}</p>` : ''}
            ${top.length ? '' : '<p class="pv-hint">No two fields are clearly linked.</p>'}
            <ol>${top.map(([a, b, x]) => `
              <li><button type="button" class="pv-pair" data-pair="${a}|${b}"><span>${esc(label(a))} <span aria-hidden="true">×</span><span class="sr"> and </span> ${esc(label(b))}</span><b style="--v:${vColor(x)}">${x.toFixed(2)}</b><small>${strength(x, a, b)}</small></button></li>`).join('')}
            </ol>
            <p class="pv-hint">Pairs that are linked by definition (like ${linkedExample}) are left out of this list. Correlation shows what goes together, not what causes what.</p>
          </div>
          <div class="pv-matrix-scroll" tabindex="0" role="region" aria-label="Correlation map">
            <table class="pv-matrix">
              <thead><tr><th scope="col"><span class="sr">Field</span></th>${fields.map((f, i) => `<th scope="col" title="${esc(label(f))}"><abbr title="${esc(label(f))}">${i + 1}</abbr></th>`).join('')}</tr></thead>
              <tbody>${fields.map((a, i) => `<tr><th scope="row"><span class="pv-mnum">${i + 1}</span>${esc(label(a))}</th>${fields.map((b) => {
                if (a === b) return '<td class="pv-diag" aria-hidden="true"></td>';
                const x = v[`${a}|${b}`];
                const on = current === `${a}|${b}`;
                const def = byDefinition(a, b);
                return `<td><button type="button" class="pv-cell${on ? ' on' : ''}${def ? ' def' : ''}${x != null && x >= 0.5 ? ' dark' : ''}" data-pair="${a}|${b}" style="--v:${vColor(x)}" aria-label="${esc(label(a))} and ${esc(label(b))}: ${x == null ? 'not enough data' : `${x.toFixed(2)}, ${strength(x, a, b)}`}" title="${esc(label(a))} × ${esc(label(b))}: ${x == null ? '–' : x.toFixed(2)} (${strength(x, a, b)})">${x == null ? '' : Math.round(x * 100)}</button></td>`;
              }).join('')}</tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
        <p class="pv-hint">The numbers in the map are the correlations multiplied by 100. Squares with a dashed border are linked by definition.</p>
      </section>`;
  }

  // ---------- Pivot engine ----------

  function compute() {
    const { rows, cols, filterFields, filters, value } = state;
    const recs = records().filter((r) => filterFields.every((f) => !filters[f] || filters[f].includes(r[f])));
    const cells = new Map();
    const tree = new Map();       // level-1 value -> Set of level-2 values
    const colVals = new Set();
    const TOTAL = '\u0003';
    const key = (prefix, col) => `${prefix.join('\u0001')}\u0002${col}`;
    const add = (k, v) => {
      let a = cells.get(k);
      if (!a) { a = { n: 0, sum: 0, min: Infinity, max: -Infinity }; cells.set(k, a); }
      if (value.agg === 'ratio') { a.sum += v[0]; a.n += v[1]; return; }
      a.n += 1; a.sum += v; a.min = Math.min(a.min, v); a.max = Math.max(a.max, v);
    };

    const { of: from = (r) => r[value.measure] } = MEASURES[value.measure];
    for (const r of recs) {
      const rv = rows.map((f) => r[f]);
      const c = cols.length ? r[cols[0]] : null;
      const v = from(r);
      if (v == null) continue; // e.g. settlement on a case that hasn't settled
      if (rv.length) {
        if (!tree.has(rv[0])) tree.set(rv[0], new Set());
        if (rv.length > 1) tree.get(rv[0]).add(rv[1]);
      }
      if (c != null) colVals.add(c);
      for (let L = 0; L <= rv.length; L++) {
        const p = rv.slice(0, L);
        add(key(p, TOTAL), v);
        if (c != null) add(key(p, c), v);
      }
    }

    const read = (a) => {
      if (!a) return null;
      switch (value.agg) {
        case 'count': return a.n;
        case 'sum': return a.sum;
        case 'average': return a.sum / a.n;
        case 'ratio': return a.n ? a.sum / a.n : null;
        case 'min': return a.min;
        case 'max': return a.max;
        default: return null;
      }
    };
    const get = (prefix, col = TOTAL) => read(cells.get(key(prefix, col)));

    const byOrder = (field) => (a, b) => orderOf(field).indexOf(a) - orderOf(field).indexOf(b);
    const sortKeys = (keys, field, prefix) => {
      const list = [...keys];
      if (state.sort === 'label') return list.sort(byOrder(field));
      const dir = state.sort === 'desc' ? -1 : 1;
      return list.sort((a, b) => ((get([...prefix, a]) ?? 0) - (get([...prefix, b]) ?? 0)) * dir || byOrder(field)(a, b));
    };

    const columns = cols.length ? [...colVals].sort(byOrder(cols[0])) : [];
    const level1 = rows.length ? sortKeys(tree.keys(), rows[0], []) : [];
    const level2 = (v1) => (rows.length > 1 ? sortKeys(tree.get(v1), rows[1], [v1]) : []);

    return { recs, get, TOTAL, columns, level1, level2 };
  }

  // ---------- Formatting ----------

  function fmt(v, measure, agg) {
    if (v == null) return '';
    if (state.showAs === 'lift') return `${v.toFixed(2)}×`;
    if (state.showAs !== 'value') return `${(v * 100).toFixed(1)}%`;
    if (agg === 'count') return Math.round(v).toLocaleString('en-US');
    if (MEASURES[measure].format === 'percent') return `${(v * 100).toFixed(1)}%`;
    if (MEASURES[measure].format === 'cents') return `$${v.toFixed(2)}`;
    if (MEASURES[measure].format === 'money') {
      if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
      if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
      if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(1)}k`;
      return `$${Math.round(v).toLocaleString('en-US')}`;
    }
    return agg === 'average' ? v.toLocaleString('en-US', { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString('en-US');
  }

  // ---------- Table ----------

  function tableHtml() {
    const { recs, get, TOTAL, columns, level1, level2 } = compute();
    const { rows, cols, value, showAs, totals } = state;
    const grand = get([]);

    // Turn a raw value into what "Show values as" asks for.
    const shown = (v, prefix, col) => {
      if (v == null || showAs === 'value' || !pctAllowed()) return v;
      if (showAs === 'lift') {
        if (!liftAllowed() || col === TOTAL || !prefix.length) return null;
        const expected = (get(prefix) * get([], col)) / grand;
        return expected ? v / expected : null;
      }
      const base = showAs === 'pctTotal' ? grand : showAs === 'pctRow' ? get(prefix) : get([], col);
      return base ? v / base : null;
    };

    // Heat map scale from the body cells only (not totals).
    let maxCell = 0;
    if (state.heat) {
      const leafPrefixes = rows.length > 1 ? level1.flatMap((a) => level2(a).map((b) => [a, b])) : level1.map((a) => [a]);
      for (const p of leafPrefixes.length ? leafPrefixes : [[]]) {
        for (const c of columns.length ? columns : [TOTAL]) maxCell = Math.max(maxCell, shown(get(p, c), p, c) ?? 0);
      }
    }
    const heat = (v, isTotal) => {
      if (showAs === 'lift') {
        const c = !state.heat || isTotal ? '' : liftColor(v);
        return c ? ` style="--heat-bg:${c}"` : '';
      }
      if (!state.heat || isTotal || v == null || !maxCell) return '';
      return ` style="--heat:${(0.05 + 0.4 * (v / maxCell)).toFixed(3)}"`;
    };

    const cellsFor = (prefix, isTotalRow) => {
      const tds = columns.map((c) => {
        const v = shown(get(prefix, c), prefix, c);
        return `<td class="num${state.heat && !isTotalRow ? ' heat' : ''}"${heat(v, isTotalRow)}>${fmt(v, value.measure, value.agg)}</td>`;
      });
      if (!columns.length || totals) {
        const v = shown(get(prefix), prefix, TOTAL);
        const isTotal = columns.length > 0 || isTotalRow;
        tds.push(`<td class="num${columns.length ? ' pv-total' : ''}${state.heat && !isTotal ? ' heat' : ''}"${heat(v, isTotal)}>${fmt(v, value.measure, value.agg)}</td>`);
      }
      return tds.join('');
    };

    const rowHeader = rows.map((f) => DIMENSIONS[f].label).join(' › ') || 'Total';
    let body = '';
    if (!rows.length) {
      body = `<tr><th scope="row" class="pv-label">All ${noun}</th>${cellsFor([], false)}</tr>`;
    } else {
      for (const v1 of level1) {
        if (rows.length > 1) {
          const open = !state.collapsed.includes(v1);
          body += `<tr class="pv-group">
            <th scope="row" class="pv-label">
              <button class="pv-toggle" type="button" data-toggle="${esc(v1)}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(v1)}">${open ? '−' : '+'}</button>${esc(v1)}
            </th>${cellsFor([v1], true)}</tr>`;
          if (open) {
            for (const v2 of level2(v1)) {
              body += `<tr><th scope="row" class="pv-label pv-indent">${esc(v2)}</th>${cellsFor([v1, v2], false)}</tr>`;
            }
          }
        } else {
          body += `<tr><th scope="row" class="pv-label">${esc(v1)}</th>${cellsFor([v1], false)}</tr>`;
        }
      }
    }
    if (rows.length && totals) {
      body += `<tr class="pv-grand"><th scope="row" class="pv-label">Grand total</th>${cellsFor([], true)}</tr>`;
    }

    const filtered = state.filterFields.filter((f) => state.filters[f]).map((f) => `${DIMENSIONS[f].label}: ${state.filters[f].length} of ${orderOf(f).length}`);
    const pctNote = showAs !== 'value' && !pctAllowed() ? ' · percentages need Sum or Count' : showAs === 'lift' && !liftAllowed() ? ' · correlation needs a Rows and a Columns field' : '';
    const corrField = rows[rows.length - 1];
    const vNow = corrField && cols[0] ? cramersV(recs, corrField, cols[0]) : null;
    const caption = `${valueName()}${rows.length ? ` by ${rows.map((f) => DIMENSIONS[f].label).join(' and ')}` : ''}${cols.length ? ` across ${DIMENSIONS[cols[0]].label}` : ''}`;

    return `
      <div class="pv-meta">
        <span>${recs.length.toLocaleString('en-US')} of ${records().length.toLocaleString('en-US')} ${noun}${filtered.length ? ` · ${filtered.join(' · ')}` : ''}${pctNote}</span>
      </div>
      ${corrField && cols[0] ? `
      <div class="pv-corrline">
        <span>Correlation between <b>${esc(DIMENSIONS[corrField].label)}</b> and <b>${esc(DIMENSIONS[cols[0]].label)}</b>:</span>
        <span class="pv-vbadge" style="--v:${vColor(vNow)}">${vNow == null ? '–' : vNow.toFixed(2)}</span>
        <span class="pv-strength">${strength(vNow, corrField, cols[0])}</span>
        ${showAs === 'lift' ? '' : '<button type="button" class="pv-link" data-showlift>Show which values go together</button>'}
      </div>
      ${showAs === 'lift' && liftAllowed() ? '<p class="pv-liftnote"><i class="pv-sw up"></i>more common together than chance (above 1×) <i class="pv-sw down"></i>less common (below 1×). 1× means no link.</p>' : ''}` : ''}
      <div class="pv-scroll" tabindex="0" role="region" aria-label="${title}">
        <table class="pv-table">
          <caption>${titleCase(esc(caption))}${showAs !== 'value' && pctAllowed() ? ` · ${SHOW_AS[showAs]}` : ''}</caption>
          <thead><tr>
            <th scope="col" class="pv-corner">${esc(rowHeader)}${cols.length ? `<span class="pv-collabel">${esc(DIMENSIONS[cols[0]].label)} →</span>` : ''}</th>
            ${columns.map((c) => `<th scope="col" class="num">${esc(c)}</th>`).join('')}
            ${!columns.length ? `<th scope="col" class="num">${esc(valueName())}</th>` : totals ? '<th scope="col" class="num pv-total">Grand total</th>' : ''}
          </tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      ${recs.length ? '' : `<p class="pv-empty">No ${noun} match these filters.</p>`}`;
  }

  // ---------- Fields panel ----------

  const dragAttrs = (field) => `draggable="true" data-drag="${field}"`;

  function chip(field, zone) {
    const label = DIMENSIONS[field].label;
    if (zone === 'filters') {
      const sel = state.filters[field];
      const all = orderOf(field);
      const count = sel ? `${sel.length} of ${all.length}` : 'All';
      return `
        <li class="pv-chip pv-chip-filter" ${dragAttrs(field)}>
          <details ${state.openFilter === field ? 'open' : ''} data-filter-details="${field}">
            <summary><span class="pv-grip" aria-hidden="true">⋮⋮</span>${esc(label)} <span class="pv-count">(${count})</span></summary>
            <div class="pv-filter-list">
              <div class="pv-filter-actions">
                <button type="button" class="pv-link" data-filter-all="${field}">Select all</button>
                <button type="button" class="pv-link" data-filter-none="${field}">Clear</button>
              </div>
              ${all.map((v) => `<label><input type="checkbox" data-filter-field="${field}" value="${esc(v)}" ${!sel || sel.includes(v) ? 'checked' : ''} /> ${esc(v)}</label>`).join('')}
            </div>
          </details>
          <button type="button" class="pv-x" data-remove="${field}" aria-label="Remove ${esc(label)} from Filters">×</button>
        </li>`;
    }
    return `
      <li class="pv-chip" ${dragAttrs(field)}>
        <span class="pv-grip" aria-hidden="true">⋮⋮</span><span class="pv-chip-name">${esc(label)}</span>
        <button type="button" class="pv-x" data-remove="${field}" aria-label="Remove ${esc(label)} from ${zone === 'rows' ? 'Rows' : 'Columns'}">×</button>
      </li>`;
  }

  // Lists fields or values, with the ones in the same section together under its name.
  function bySection(entries, item, wrap) {
    const names = [...new Set(entries.map(([, d]) => d.section))];
    return names.map((name) => {
      const inner = entries.filter(([, d]) => d.section === name).map(item).join('');
      return name ? wrap(name, inner) : inner;
    }).join('');
  }
  const sectionHtml = (name, inner) => `<div class="pv-group-list" role="group" aria-label="${esc(name)}"><span class="pv-group-name" aria-hidden="true">${esc(name)}</span>${inner}</div>`;

  function addSelect(zone) {
    const full = MAX[zone] && state[zone].length >= MAX[zone];
    const free = Object.keys(DIMENSIONS).filter((f) => zoneOf(f) !== zone);
    if (!free.length) return '';
    return `
      <select class="pv-add" data-add="${zone}" aria-label="Add a field to ${zone === 'filters' ? 'Filters' : zone === 'rows' ? 'Rows' : 'Columns'}">
        <option value="">${full ? '↻ Replace with…' : '+ Add field'}</option>
        ${bySection(free.map((f) => [f, DIMENSIONS[f]]), ([f, d]) => `<option value="${f}">${d.within ? '&nbsp;&nbsp;&nbsp;' : ''}${esc(d.label)}</option>`, (name, inner) => `<optgroup label="${esc(name)}">${inner}</optgroup>`)}
      </select>`;
  }

  function panelHtml() {
    const v = state.value;
    const m = MEASURES[v.measure];
    return `
      <div class="pv-panel-head">
        <h3>${fieldsTitle}</h3>
        <button type="button" class="pv-link" data-reset>Reset</button>
      </div>
      <p class="pv-hint">Tick fields, drag them between areas, or use the menus.</p>

      <div class="pv-fieldlist" data-zone="list" aria-label="Fields">
        <span class="pv-zone-title">Fields</span>
        ${bySection(Object.entries(DIMENSIONS), ([f, d]) => `
          <label class="pv-field${d.within ? ' within' : ''}" ${dragAttrs(f)}>
            <input type="checkbox" data-dim="${f}" ${usedDims().includes(f) ? 'checked' : ''} />
            <span>${esc(d.label)}</span>
            ${zoneOf(f) ? `<span class="pv-where">${{ rows: 'Rows', cols: 'Columns', filters: 'Filters' }[zoneOf(f)]}</span>` : ''}
          </label>`, sectionHtml)}
        <span class="pv-zone-title pv-sub">Values (pick one)</span>
        ${bySection(Object.entries(MEASURES), ([f, d]) => `
          <label class="pv-field" ${dragAttrs(f)}>
            <input type="radio" name="pv-measure" data-measure="${f}" ${v.measure === f ? 'checked' : ''} />
            <span>${esc(d.label)}</span><span class="pv-sigma" aria-hidden="true">Σ</span>
          </label>`, sectionHtml)}
      </div>

      <div class="pv-areas">
        <div class="pv-zone" data-zone="filters">
          <span class="pv-zone-title">▾ Filters</span>
          <ul class="pv-chips">${state.filterFields.map((f) => chip(f, 'filters')).join('')}</ul>
          ${addSelect('filters')}
        </div>
        <div class="pv-zone" data-zone="cols">
          <span class="pv-zone-title">⫼ Columns</span>
          <ul class="pv-chips">${state.cols.map((f) => chip(f, 'cols')).join('')}</ul>
          ${addSelect('cols')}
        </div>
        <div class="pv-zone" data-zone="rows">
          <span class="pv-zone-title">☰ Rows <small>(up to 2)</small></span>
          <ul class="pv-chips">${state.rows.map((f) => chip(f, 'rows')).join('')}</ul>
          ${addSelect('rows')}
        </div>
        <div class="pv-zone" data-zone="values">
          <span class="pv-zone-title">Σ Values</span>
          <div class="pv-chip pv-chip-value">
            ${m.plain ? `<span class="pv-chip-name">${esc(m.label)}</span>` : `<label class="pv-inline">
              <span class="sr">Summarize ${esc(m.label)} by</span>
              <select data-agg>${m.aggs.map((a) => `<option value="${a}" ${a === v.agg ? 'selected' : ''}>${AGG_LABEL[a]}</option>`).join('')}</select>
            </label>
            <span class="pv-chip-name">of ${esc(m.label)}</span>`}
          </div>
          <label class="pv-stack">
            <span>Show values as</span>
            <select data-showas>${Object.entries(SHOW_AS).map(([k, l]) => `<option value="${k}" ${k === state.showAs ? 'selected' : ''} ${(k !== 'value' && !pctAllowed()) || (k === 'lift' && !liftAllowed()) ? 'disabled' : ''}>${l}</option>`).join('')}</select>
          </label>
        </div>
      </div>

      <div class="pv-options">
        <label class="pv-stack">
          <span>Sort rows</span>
          <select data-sort>
            <option value="label" ${state.sort === 'label' ? 'selected' : ''}>A to Z (natural order)</option>
            <option value="desc" ${state.sort === 'desc' ? 'selected' : ''}>Largest to smallest</option>
            <option value="asc" ${state.sort === 'asc' ? 'selected' : ''}>Smallest to largest</option>
          </select>
        </label>
        ${totalsChoice ? `<label class="pv-check"><input type="checkbox" data-totals ${state.totals ? 'checked' : ''} /> Grand totals</label>` : ''}
        <label class="pv-check"><input type="checkbox" data-heat ${state.heat ? 'checked' : ''} /> Color scale</label>
      </div>`;
  }

  // ---------- Changes ----------

  function placeDim(field, zone) {
    if (!DIMENSIONS[field]) return;
    const from = zoneOf(field);
    state.rows = state.rows.filter((f) => f !== field);
    state.cols = state.cols.filter((f) => f !== field);
    state.filterFields = state.filterFields.filter((f) => f !== field);
    if (from === 'filters' && zone !== 'filters') delete state.filters[field];
    if (zone === 'rows') { state.rows.push(field); if (state.rows.length > MAX.rows) state.rows.splice(MAX.rows - 1, 1); }
    if (zone === 'cols') state.cols = [field];
    if (zone === 'filters') state.filterFields.push(field);
    if (zone === 'list') delete state.filters[field];
  }

  function setMeasure(measure) {
    if (!MEASURES[measure]) return;
    const aggs = MEASURES[measure].aggs;
    if (state.value.measure === measure) return;
    // Like Excel: a number field starts as Sum.
    state.value = { measure, agg: aggs.includes('sum') ? 'sum' : aggs[0] };
    if (!pctAllowed()) state.showAs = 'value';
  }

  // ---------- Mount ----------

  function view() {
    return `
      <section class="card pv-card" aria-labelledby="pv-title">
        <div class="card-head">
          <div>
            <h2 id="pv-title">${title}</h2>
            <p class="sub">${intro}</p>
          </div>
          <button type="button" class="btn btn-small pv-panel-toggle" aria-expanded="true" aria-controls="pv-panel">Hide fields</button>
        </div>
        ${toolbar ? toolbar.view() : ''}
        <div class="pv-layout">
          <aside class="pv-panel" id="pv-panel" aria-label="${fieldsTitle}"></aside>
          <div class="pv-main"></div>
        </div>
        <div class="pv-corr-wrap"></div>
        <p class="note">${note}</p>
      </section>`;
  }

  function bind(root) {
    const card = root.querySelector('.pv-card');
    if (!card) return;
    const panel = card.querySelector('.pv-panel');
    const main = card.querySelector('.pv-main');
    const corrWrap = card.querySelector('.pv-corr-wrap');
    const toggle = card.querySelector('.pv-panel-toggle');

    const render = () => {
      panel.innerHTML = panelHtml();
      main.innerHTML = tableHtml();
      corrWrap.innerHTML = correlationHtml();
      card.classList.toggle('pv-collapsed', !state.panelOpen);
      toggle.setAttribute('aria-expanded', String(state.panelOpen));
      toggle.textContent = state.panelOpen ? 'Hide fields' : 'Show fields';
    };
    const update = (fn) => {
      fn();
      if (state.showAs === 'lift' && !liftAllowed()) state.showAs = 'value';
      save();
      render();
    };

    toolbar?.bind(card, render);
    toggle.addEventListener('click', () => update(() => { state.panelOpen = !state.panelOpen; }));

    panel.addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('[data-dim]')) update(() => (t.checked ? placeDim(t.dataset.dim, 'rows') : placeDim(t.dataset.dim, 'list')));
      else if (t.matches('[data-measure]')) update(() => setMeasure(t.dataset.measure));
      else if (t.matches('[data-agg]')) update(() => { state.value.agg = t.value; if (!pctAllowed()) state.showAs = 'value'; });
      else if (t.matches('[data-showas]')) update(() => { state.showAs = t.value; });
      else if (t.matches('[data-sort]')) update(() => { state.sort = t.value; });
      else if (t.matches('[data-totals]')) update(() => { state.totals = t.checked; });
      else if (t.matches('[data-heat]')) update(() => { state.heat = t.checked; });
      else if (t.matches('[data-add]') && t.value) update(() => placeDim(t.value, t.dataset.add));
      else if (t.matches('[data-filter-field]')) {
        const f = t.dataset.filterField;
        update(() => {
          const checked = [...panel.querySelectorAll(`[data-filter-field="${f}"]:checked`)].map((i) => i.value);
          state.filters[f] = checked.length === orderOf(f).length ? undefined : checked;
          if (!state.filters[f]) delete state.filters[f];
          state.openFilter = f;
        });
      }
    });

    panel.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.matches('[data-remove]')) update(() => placeDim(t.dataset.remove, 'list'));
      else if (t.matches('[data-reset]')) update(() => { state = structuredClone(DEFAULT); });
      else if (t.matches('[data-filter-all]')) update(() => { delete state.filters[t.dataset.filterAll]; state.openFilter = t.dataset.filterAll; });
      else if (t.matches('[data-filter-none]')) update(() => { state.filters[t.dataset.filterNone] = []; state.openFilter = t.dataset.filterNone; });
    });

    // Remember which filter list is open across redraws.
    panel.addEventListener('toggle', (e) => {
      const d = e.target;
      if (!d.matches?.('[data-filter-details]')) return;
      if (d.open) state.openFilter = d.dataset.filterDetails;
      else if (state.openFilter === d.dataset.filterDetails) state.openFilter = null;
    }, true);

    // Drag and drop between areas.
    panel.addEventListener('dragstart', (e) => {
      const el = e.target.closest('[data-drag]');
      if (!el) return;
      e.dataTransfer.setData('text/plain', el.dataset.drag);
      e.dataTransfer.effectAllowed = 'move';
      el.classList.add('pv-dragging');
    });
    panel.addEventListener('dragend', (e) => {
      e.target.closest?.('[data-drag]')?.classList.remove('pv-dragging');
      panel.querySelectorAll('.pv-over').forEach((z) => z.classList.remove('pv-over'));
    });
    panel.addEventListener('dragover', (e) => {
      const zone = e.target.closest('[data-zone]');
      if (!zone) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      panel.querySelectorAll('.pv-over').forEach((z) => z !== zone && z.classList.remove('pv-over'));
      zone.classList.add('pv-over');
    });
    panel.addEventListener('drop', (e) => {
      const zone = e.target.closest('[data-zone]');
      if (!zone) return;
      e.preventDefault();
      const field = e.dataTransfer.getData('text/plain');
      const z = zone.dataset.zone;
      update(() => {
        if (MEASURES[field]) { if (z === 'values') setMeasure(field); return; }
        if (DIMENSIONS[field] && z !== 'values') placeDim(field, z);
      });
    });

    card.addEventListener('click', (e) => {
      if (!main.contains(e.target) && !corrWrap.contains(e.target)) return;
      const pair = e.target.closest('[data-pair]');
      if (pair) {
        const [a, b] = pair.dataset.pair.split('|');
        update(() => {
          state.filterFields = state.filterFields.filter((f) => f !== a && f !== b);
          delete state.filters[a]; delete state.filters[b];
          state.rows = [a]; state.cols = [b];
          state.value = { ...DEFAULT.value };
          state.showAs = 'lift';
        });
        card.querySelector('.pv-main')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        card.querySelector('.pv-scroll')?.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest('[data-showlift]')) { update(() => { if (!pctAllowed()) state.value = { ...DEFAULT.value }; state.showAs = 'lift'; }); return; }
      const t = e.target.closest('[data-toggle]');
      if (!t) return;
      const v = t.dataset.toggle;
      update(() => {
        state.collapsed = state.collapsed.includes(v) ? state.collapsed.filter((x) => x !== v) : [...state.collapsed, v];
      });
    });

    render();
  }

  return { view, bind };
}

// The fields in the Case Analysis Table, by what they tell you. The rest of DIMENSIONS is only in the spreadsheet
// below it: those fields either repeat one of these (the case type already gives the theory of liability,
// liability basis and kind of defendant) or are the same for nearly every case (court, claim type, procedure).
const SECTIONS = {
  'Kind of case': ['practiceGroup', 'caseType', 'injuryType', 'injury'],
  'Strength of the case': ['valueTier', 'clarity', 'causation', 'coverage'],
  Progress: ['stage', 'solStatus'],
  'Who and where': ['source', 'caseManager', 'state'],
};
const CASE_FIELDS = Object.fromEntries(Object.entries(SECTIONS).flatMap(([section, fields]) => fields.map((f) => [f, { ...DIMENSIONS[f], section }])));
CASE_FIELDS.caseType.within = true; // each case type belongs to one practice group
CASE_FIELDS.injury.within = true; // and each injury to one injury type

const cases = createPivot({
  storeKey: 'revops.pivot.cases',
  records: () => RECORDS,
  dimensions: CASE_FIELDS,
  measures: MEASURES,
  start: { filterFields: ['stage', 'source'], rows: ['practiceGroup'], cols: ['valueTier'], value: { measure: 'cases', agg: 'count' } },
  noun: 'cases',
  title: 'Case Analysis Table',
  fieldsTitle: 'Case Analysis Table Fields',
  intro: 'Slice personal injury cases by the kind of case, how strong it is, how far along it is, and where it came from and who is handling it, the way you would in Excel',
  note: 'Sample data. These numbers are hypothetical.',
  topNote: 'This is auto-generated based on backend calculations of the correlations between the different groups, and is constantly updated with every new case added to our CRM.',
  linkedExample: 'case type and practice group, injury and injury type, or stage and SOL deadline',
});
export const pivotView = cases.view;
export const bindPivot = cases.bind;
