// All cases and Cases by phase, at the top of Activity Mapping by Cases: the totals, then how many cases
// sit in each phase and what they are worth. Picking a phase shows its cases in the spreadsheet.

import { RECORDS, DIMENSIONS, SETTLED_STAGES } from './cases-data.js';

// The phases are the stages used everywhere else on the page, from light to dark in order.
const ABOUT = {
  Intake: ['Signed up and file opened', '#d6d4fb'],
  'Medical records request': ['In treatment or gathering records', '#b3b0f7'],
  Demand: ['Demand being sent', '#8f8af4'],
  'Carrier requests': ['Waiting on the insurance carrier', '#6b64f1'],
  Negotiations: ['Offers going back and forth', '#3e36ee'],
  'Signed release requested': ['Settlement agreed', '#231c96'],
};
const PHASES = DIMENSIONS.stage.order.map((label) => ({ label, desc: ABOUT[label][0], color: ABOUT[label][1], cases: RECORDS.filter((c) => c.stage === label) }));

const money = (v) => '$' + (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : `${Math.round(v / 1000)}k`);
const count = (n) => n.toLocaleString('en-US');
const worth = (list) => list.reduce((a, c) => a + c.value, 0);

function kpisHtml() {
  const open = RECORDS.filter((c) => !SETTLED_STAGES.includes(c.stage)).length;
  const late = RECORDS.filter((c) => DIMENSIONS.stage.order.indexOf(c.stage) >= DIMENSIONS.stage.order.indexOf('Demand')).length;
  const tile = (label, value, unit = '') => `<div><span class="k-label">${label}</span><span class="k-val">${value}${unit ? ` <span class="k-unit">${unit}</span>` : ''}</span></div>`;
  return `
    <div class="kpis">
      ${tile('Open cases', count(open), `of ${count(RECORDS.length)}`)}
      ${tile('Total case value', money(worth(RECORDS)))}
      ${tile('Average case value', money(worth(RECORDS) / RECORDS.length))}
      ${tile('At demand or later', count(late), `of ${count(RECORDS.length)}`)}
    </div>
    <p class="note">${count(RECORDS.filter((c) => c.value >= 250000).length)} cases are worth $250k or more. Case value is what each case is expected to settle for. Sample data.</p>`;
}

const phasesHtml = (picked) => `
    <div class="cs-phases">
      ${PHASES.map((p) => `
        <button class="cs-phase ${p.label === picked ? 'on' : ''}" type="button" data-phase="${p.label}" aria-pressed="${p.label === picked}">
          <span class="cs-phase-top"><i class="sw" style="background:${p.color}"></i>${p.label}</span>
          <span class="cs-phase-num">${count(p.cases.length)}<small> cases</small></span>
          <span class="cs-phase-val">${money(worth(p.cases))}</span>
          <span class="cs-phase-desc">${p.desc}</span>
        </button>`).join('')}
    </div>
    <div class="cs-split" role="img" aria-label="Case value by phase">
      ${PHASES.map((p) => `<span style="width:${(worth(p.cases) / worth(RECORDS)) * 100}%;background:${p.color}" title="${p.label}: ${money(worth(p.cases))}"></span>`).join('')}
    </div>`;

export function allCasesView() {
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <h2>All cases</h2>
          <p class="sub">Every case opened in the last two years</p>
        </div>
      </div>
      ${kpisHtml()}
    </section>`;
}

export function casePhasesView() {
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <h2>Cases by phase</h2>
          <p class="sub">The number of cases and their value at each phase. Pick a phase to see its cases in the spreadsheet at the bottom of the page.</p>
        </div>
      </div>
      <div class="cs-phase-wrap">${phasesHtml()}</div>
    </section>`;
}

// sheet is what bindCaseSheet returns: the stage it is filtered to, and a way to change that.
export function bindCasePhases(root, sheet) {
  const wrap = root.querySelector('.cs-phase-wrap');
  wrap.innerHTML = phasesHtml(sheet.stage());
  sheet.onChange(() => wrap.querySelectorAll('[data-phase]').forEach((b) => {
    const on = b.dataset.phase === sheet.stage();
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  }));
  wrap.addEventListener('click', (e) => {
    const phase = e.target.closest('[data-phase]')?.dataset.phase;
    if (phase) sheet.showStage(phase === sheet.stage() ? null : phase);
  });
}
