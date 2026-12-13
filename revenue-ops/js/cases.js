// Cases overview page: every possible case across the incoming companies in
// one place — totals, how many sit in each phase, and a table that can be
// filtered by phase and sorted by value or next date.
import { SAMPLE_COMPANIES as COMPANIES } from './sample-cases-data.js';
import { STATE_NAMES } from './users-data.js';
import { companyLink } from '../../js/companyPanel.js';

// Each company names its steps a little differently, so cases are grouped
// into four broad phases by where their current step sits.
const PHASES = [
  { id: 'opened', label: 'Opened', desc: 'Intake, notice or claim opened', color: '#b9d3d6' },
  { id: 'review', label: 'Records & review', desc: 'Medical records, treatment, liens, experts', color: '#6f9ea5' },
  { id: 'demand', label: 'Demand', desc: 'Demand sent or case filed', color: '#2f6f79' },
  { id: 'closing', label: 'Closing', desc: 'Settlement or payout', color: '#1d3a3f' },
];

function phaseOf(cs) {
  const step = cs.timeline[cs.stage][0];
  if (cs.stage === 0) return 'opened';
  if (cs.stage === cs.timeline.length - 1) return 'closing';
  if (step === 'Demand' || step === 'Filing') return 'demand';
  return 'review';
}

const CASES = COMPANIES.flatMap((c) => c.cases.map((cs) => {
  const next = cs.timeline[cs.stage + 1];
  return {
    ...cs,
    company: c.company,
    state: c.state,
    phase: phaseOf(cs),
    step: cs.timeline[cs.stage][0],
    nextStep: next ? next[0] : null,
    nextDate: next ? next[1] : cs.timeline[cs.stage][1],
  };
}));

const state = { phase: '', sort: 'size', dir: -1 };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(v % 1e6 ? 2 : 0).replace(/\.?0+$/, '') + 'M' : Math.round(v / 1000) + 'k');
const date = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const sum = (list) => list.reduce((a, c) => a + c.size, 0);

function kpisHtml() {
  const total = sum(CASES);
  const big = CASES.filter((c) => c.size >= 500000).length;
  const late = CASES.filter((c) => c.phase === 'demand' || c.phase === 'closing').length;
  return `
    <div class="kpis">
      <div><span class="k-label">Open cases</span><span class="k-val">${CASES.length}</span></div>
      <div><span class="k-label">Total case value</span><span class="k-val">${money(total)}</span></div>
      <div><span class="k-label">Average case value</span><span class="k-val">${money(total / CASES.length)}</span></div>
      <div><span class="k-label">At demand or later</span><span class="k-val">${late} <span class="k-unit">of ${CASES.length}</span></span></div>
    </div>
    <p class="note">${big} cases are worth $500k or more.</p>`;
}

function phasesHtml() {
  const total = sum(CASES);
  return `
    <div class="cs-phases">
      ${PHASES.map((p) => {
        const list = CASES.filter((c) => c.phase === p.id);
        const on = state.phase === p.id;
        return `
          <button class="cs-phase ${on ? 'on' : ''}" type="button" data-phase="${p.id}" aria-pressed="${on}">
            <span class="cs-phase-top"><i class="sw" style="background:${p.color}"></i>${p.label}</span>
            <span class="cs-phase-num">${list.length}<small> ${list.length === 1 ? 'case' : 'cases'}</small></span>
            <span class="cs-phase-val">${money(sum(list))}</span>
            <span class="cs-phase-desc">${p.desc}</span>
          </button>`;
      }).join('')}
    </div>
    <div class="cs-split" role="img" aria-label="Case value by phase">
      ${PHASES.map((p) => {
        const v = sum(CASES.filter((c) => c.phase === p.id));
        return v ? `<span style="width:${(v / total) * 100}%;background:${p.color}" title="${p.label}: ${money(v)}"></span>` : '';
      }).join('')}
    </div>`;
}

const COLS = [
  { key: 'type', label: 'Case', cls: 'text' },
  { key: 'company', label: 'Company', cls: 'text' },
  { key: 'size', label: 'Value', cls: 'num' },
  { key: 'step', label: 'Current step', cls: 'text' },
  { key: 'nextDate', label: 'Next step', cls: 'text' },
];

function tableHtml() {
  const list = CASES
    .filter((c) => !state.phase || c.phase === state.phase)
    .sort((a, b) => {
      const x = a[state.sort]; const y = b[state.sort];
      return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * state.dir;
    });
  const phase = PHASES.find((p) => p.id === state.phase);
  return `
    <div class="results-line">
      <span>Showing ${list.length} of ${CASES.length} cases${phase ? ` in ${phase.label}` : ''}</span>
      ${phase ? '<button class="btn btn-small cs-clear" type="button">Show all phases</button>' : ''}
    </div>
    <div class="table-scroll">
      <table class="cust-table cs-table">
        <thead>
          <tr>
            ${COLS.map((c) => `
              <th class="${c.cls}" scope="col" ${state.sort === c.key ? `aria-sort="${state.dir > 0 ? 'ascending' : 'descending'}"` : ''}>
                <button type="button" data-sort="${c.key}">${c.label}<span class="arrow" aria-hidden="true">${state.sort === c.key ? (state.dir > 0 ? '↑' : '↓') : ''}</span></button>
              </th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${list.map((c) => `
            <tr>
              <td class="text"><span class="company">${esc(c.type)}</span><span class="sub-val cs-desc">${esc(c.desc)}</span></td>
              <td class="text nowrap">${companyLink(c.company)}<span class="sub-val">${esc(STATE_NAMES[c.state] || c.state)}</span></td>
              <td class="num">${money(c.size)}</td>
              <td class="text nowrap">${esc(c.step)}<span class="sub-val">Step ${c.stage + 1} of ${c.timeline.length}</span></td>
              <td class="text nowrap">${c.nextStep ? esc(c.nextStep) : 'Final step'}<span class="sub-val">${date(c.nextDate)}</span></td>
            </tr>`).join('')}
        </tbody>
        <tfoot>
          <tr><td class="text" colspan="2">Total</td><td class="num">${money(sum(list))}</td><td colspan="2"></td></tr>
        </tfoot>
      </table>
    </div>`;
}

export function casesView() {
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <h2>All cases</h2>
          <p class="sub">Possible cases across incoming companies</p>
        </div>
      </div>
      ${kpisHtml()}
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Cases by phase</h2>
          <p class="sub">Count and value at each phase. Pick a phase to filter the table below.</p>
        </div>
      </div>
      <div class="cs-phase-wrap">${phasesHtml()}</div>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <h2>Case list</h2>
          <p class="sub">Sort by any column</p>
        </div>
      </div>
      <div class="cs-table-wrap">${tableHtml()}</div>
      <p class="note">Sample data.</p>
    </section>`;
}

export function bindCases(root) {
  const phases = root.querySelector('.cs-phase-wrap');
  const table = root.querySelector('.cs-table-wrap');
  if (!phases) return;
  const redraw = () => { phases.innerHTML = phasesHtml(); table.innerHTML = tableHtml(); };

  phases.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-phase]');
    if (!btn) return;
    state.phase = state.phase === btn.dataset.phase ? '' : btn.dataset.phase;
    redraw();
  });
  table.addEventListener('click', (e) => {
    if (e.target.closest('.cs-clear')) { state.phase = ''; redraw(); return; }
    const th = e.target.closest('[data-sort]');
    if (!th) return;
    const key = th.dataset.sort;
    if (state.sort === key) state.dir *= -1;
    else { state.sort = key; state.dir = key === 'size' ? -1 : 1; }
    table.innerHTML = tableHtml();
  });
}
