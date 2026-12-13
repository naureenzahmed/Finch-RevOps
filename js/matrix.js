import { ACCOUNTS, SLOTS, SIZES, INDUSTRIES, STAGES } from './data.js';
import { setAccountsFilter } from './accounts.js';
import { renderQualification } from './qualification.js';
import { whyHtml } from './why.js';

const MEASURES = [
  { id: 'coverage', label: 'Committee coverage' },
  { id: 'engaged', label: 'Engaged in 30 days' },
  { id: 'aware', label: 'Aware or above' },
  { id: 'gaps', label: 'Accounts with a gap' },
];
const SHADES = ['#ffffff', '#eef2f5', '#e1e8ee', '#d3dde6', '#c3d1dd'];

const ui = { size: '1000-4999', measure: 'coverage', sel: null };

// Everything about one cell: one slot, one industry group, one size band.
function cellStats(slot, industry, size) {
  const accounts = ACCOUNTS.filter((a) => a.industry === industry.name && a.size === size);
  const covered = accounts.filter((a) => a.people.some((p) => p.slotId === slot.id));
  const contacts = covered.flatMap((a) => a.people.filter((p) => p.slotId === slot.id));
  const engaged = covered.filter((a) => a.stage === 'Engaged' || a.stage === 'Hot');
  const aware = covered.filter((a) => a.stage !== 'Unaware');
  const n = accounts.length;
  const pct = (x, of) => (of ? Math.round((x / of) * 100) : 0);
  return {
    accounts,
    gaps: n - covered.length,
    contacts: contacts.length,
    coverage: pct(covered.length, n),
    engaged: pct(engaged.length, covered.length),
    engagedN: engaged.length,
    aware: pct(aware.length, covered.length),
    awareN: aware.length,
    covered: covered.length,
    byStage: Object.fromEntries(STAGES.map((s) => [s, accounts.filter((a) => a.stage === s).length])),
  };
}

function display(st) {
  switch (ui.measure) {
    case 'engaged': return { value: st.engaged, main: `${st.engaged}%`, sub: `${st.engagedN} of ${st.covered} accounts` };
    case 'aware': return { value: st.aware, main: `${st.aware}%`, sub: `${st.awareN} of ${st.covered} accounts` };
    case 'gaps': return { value: st.gaps, main: st.gaps.toLocaleString(), sub: `of ${st.accounts.length} accounts` };
    default: return { value: st.coverage, main: `${st.coverage}%`, sub: `${st.gaps.toLocaleString()} gaps` };
  }
}

// The activity grid, with Qualification below it. Each redraws on its own.
export function renderMatrix(el, { search }) {
  el.innerHTML = '<div></div><section class="mx-qual" aria-label="Qualification"></section>';
  drawGrid(el.firstElementChild);
  renderQualification(el.lastElementChild, { search });
}

function drawGrid(el) {
  const grid = INDUSTRIES.map((ind) => SLOTS.map((s) => ({ slot: s, ind, st: cellStats(s, ind, ui.size) })));
  const flat = grid.flat().map((c) => ({ ...c, d: display(c.st) }));
  const max = Math.max(1, ...flat.map((c) => c.d.value));
  const shade = (v) => (v <= 0 ? SHADES[0] : SHADES[Math.min(4, Math.ceil((v / max) * 4))]);
  const unit = ui.measure === 'gaps' ? '' : '%';
  const measure = MEASURES.find((m) => m.id === ui.measure);
  const sel = ui.sel && flat.find((c) => c.slot.id === ui.sel.slot && c.ind.name === ui.sel.ind);

  el.innerHTML = `
    <h1>Team Activity Mapping</h1>
    ${whyHtml('matrix')}
    <p class="lede">${SLOTS.length * INDUSTRIES.length} cells: every persona slot against every industry group, at one size band.</p>
    <div class="mx-controls">
      <div>
        <div class="mx-label">Company size</div>
        <div class="seg small" role="group" aria-label="Company size">
          ${SIZES.map((s) => `<button type="button" data-size="${s}" class="${s === ui.size ? 'on' : ''}" aria-pressed="${s === ui.size}">${s}</button>`).join('')}
        </div>
      </div>
      <div>
        <div class="mx-label">Measure</div>
        <select class="select small-sq" data-measure aria-label="Measure">
          ${MEASURES.map((m) => `<option value="${m.id}" ${m.id === ui.measure ? 'selected' : ''}>${m.label}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="mx-legend">None ${SHADES.map((c) => `<i style="background:${c}"></i>`).join('')} ${max}${unit} highest</div>

    <div class="mx-layout ${sel ? 'with-panel' : ''}">
      <div class="mx-table-wrap">
        <table class="mx">
          <thead><tr><th>Industry group</th>${SLOTS.map((s) => `<th class="num-col">${s.label}</th>`).join('')}</tr></thead>
          <tbody>
            ${grid.map((row) => `
              <tr>
                <th scope="row">${row[0].ind.name}${row[0].ind.tag ? ` <span class="chip ${row[0].ind.tagTone === 'amber' ? 'amber' : 'dashed'} tiny">${row[0].ind.tag}</span>` : ''}</th>
                ${row.map((c) => {
                  const d = display(c.st);
                  const on = sel && sel.slot.id === c.slot.id && sel.ind.name === c.ind.name;
                  return `<td class="mx-cell ${on ? 'sel' : ''}" style="background:${shade(d.value)}">
                    <button type="button" data-cell="${c.slot.id}|${c.ind.name}" aria-pressed="${!!on}" aria-label="${c.ind.name}, ${c.slot.label}: ${d.main}">
                      <span class="v">${d.main}</span><span class="s">${d.sub}</span>
                    </button></td>`;
                }).join('')}
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <aside class="mx-panel">${sel ? panel(sel) : '<p class="mx-hint">Select a cell to see its accounts, contacts and message.</p>'}</aside>
    </div>
    <p class="mx-foot">Each number is ${measure.label} for that cell. Pick one to see its message.</p>
  `;

  const redraw = () => drawGrid(el);
  el.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => { ui.size = b.dataset.size; redraw(); }));
  el.querySelector('[data-measure]').addEventListener('change', (e) => { ui.measure = e.target.value; redraw(); });
  el.querySelectorAll('[data-cell]').forEach((b) => b.addEventListener('click', () => {
    const [slot, ind] = b.dataset.cell.split('|');
    ui.sel = ui.sel && ui.sel.slot === slot && ui.sel.ind === ind ? null : { slot, ind };
    redraw();
  }));
  el.querySelector('[data-close]')?.addEventListener('click', () => { ui.sel = null; redraw(); });
  el.querySelector('[data-open-accounts]')?.addEventListener('click', () => {
    setAccountsFilter({ industry: sel.ind.name, size: ui.size });
    location.hash = '#/sales/accounts';
  });
}

function panel({ slot, ind, st }) {
  const p = ind.proof;
  const named = p.signed ? `${p.signed} signed client${p.signed > 1 ? 's' : ''} here to name.` : 'No signed client here to name yet.';
  const stageChip = (s) => `<span class="badge ${s} ${st.byStage[s] ? '' : 'zero'}">${s} ${st.byStage[s].toLocaleString()}</span>`;
  return `
    <button class="mx-close" type="button" data-close aria-label="Close">×</button>
    <div class="mx-p-meta">${slot.label} · ${ui.size}</div>
    <div class="mx-p-meta">Worked with Email <u>${slot.email}</u> · LinkedIn <u>${slot.linkedin}</u></div>
    <h3>${ind.name}</h3>
    <p class="mx-p-muted">${ind.useCase}</p>
    <p class="mx-p-muted">Written from ${p.companies} companies: ${p.signed} signed, ${p.legal} reached legal, ${p.pricing} reached pricing, ${p.scoping} reached scoping, ${p.qualified} qualified only. ${named}</p>
    <div class="mx-tiles">
      <div><span>Committee coverage</span><b>${st.coverage}%</b></div>
      <div><span>Contacts</span><b>${st.contacts.toLocaleString()}</b></div>
      <div><span>Slot gaps</span><b>${st.gaps.toLocaleString()}</b></div>
    </div>
    <div class="mx-p-label">Accounts by stage</div>
    <div class="mx-stages">${STAGES.map(stageChip).join('')}</div>
    <div class="mx-p-label">Pain point</div>
    ${ind.pain[slot.line].map((t) => `<p class="mx-p-text">${t}</p>`).join('')}
    <div class="mx-p-label">Value prop</div>
    ${ind.value[slot.line].map((t) => `<p class="mx-p-text">${t}</p>`).join('')}
    <button class="btn" type="button" data-open-accounts>Open these ${st.accounts.length.toLocaleString()} accounts</button>
  `;
}
