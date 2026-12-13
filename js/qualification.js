import { DEALS, BANT, DEAL_STAGES, REPS, ME, INDUSTRY_NAMES } from './data.js';
import { companySample, stateName } from './companyPanel.js';

const PIPELINES = { live: 'Live pipeline', won: 'Closed won', lost: 'Closed lost', all: 'All deals' };
const REACHED = { '': 'Any stage', Scoping: 'Scoping or later', Pricing: 'Pricing or later', Legal: 'Legal' };
const SMALL = 10; // Below this many deals, show counts instead of a percentage.

const ui = { pipeline: 'live', book: 'everyone', industry: '', reached: '' };

// Where a company is, as its company panel shows it.
const places = new Map();
function stateOf(name) {
  if (!places.has(name)) places.set(name, stateName(companySample(name).about.place));
  return places.get(name);
}

function deals(search) {
  return DEALS.filter((d) => (ui.pipeline === 'all' || d.pipeline === ui.pipeline)
    && (ui.book === 'everyone' || d.rep === ME)
    && (!ui.industry || d.industry === ui.industry)
    && (!ui.reached || DEAL_STAGES.indexOf(d.reached) >= DEAL_STAGES.indexOf(ui.reached))
    && (!search || d.name.toLowerCase().includes(search) || d.rep.toLowerCase().includes(search)));
}

function tally(list, el) {
  const t = { yes: 0, no: 0, unclear: 0, blank: 0, prose: 0 };
  list.forEach((d) => {
    const a = d.answers[el];
    t[a.v]++;
    if (a.prose) t.prose++;
  });
  t.answered = t.yes + t.no;
  t.pct = t.answered ? Math.round((t.yes / t.answered) * 100) : null;
  return t;
}

// Lower rates get a warmer cell, so the gaps stand out.
function heat(pct) {
  if (pct == null) return 'transparent';
  const a = Math.max(0, (85 - pct) / 85) * 0.75;
  return `rgba(251, 196, 120, ${a.toFixed(2)})`;
}

function rateCell(list, el) {
  const t = tally(list, el);
  if (list.length < SMALL) return `<td class="r">${t.answered ? `${t.yes}/${t.answered}` : '—'}</td>`;
  return `<td class="r" style="background:${heat(t.pct)}">${t.pct == null ? '—' : `${t.pct}%`}</td>`;
}

// A section of Activity Mapping, so its headings start at h2.
export function renderQualification(el, { search }) {
  const list = deals(search);
  const answered = list.filter((d) => BANT.some((b) => d.answers[b].v !== 'blank'));
  const tallies = BANT.map((b) => ({ el: b, ...tally(answered, b) }));
  const ranked = tallies.filter((t) => t.pct != null).sort((x, y) => x.pct - y.pct);
  const low = ranked[0];
  const high = ranked[ranked.length - 1];
  const pipeWord = { live: 'live ', won: 'won ', lost: 'lost ', all: '' }[ui.pipeline];

  const reps = REPS.map((r) => ({ r, d: answered.filter((x) => x.rep === r) })).filter((x) => x.d.length);
  const byState = new Map();
  answered.forEach((d) => { const at = stateOf(d.name); byState.set(at, [...(byState.get(at) || []), d]); });
  const states = [...byState].map(([i, d]) => ({ i, d })).sort((x, y) => y.d.length - x.d.length);

  const sel = (key, label, options) => `
    <label class="q-filter"><span>${label}</span>
      <select class="select small-sq" data-f="${key}">
        ${Object.entries(options).map(([v, l]) => `<option value="${v}" ${ui[key] === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>`;

  el.innerHTML = `
    <div class="section-head"><h2>Qualification</h2></div>
    <div class="q-filters">
      ${sel('pipeline', 'Deals', PIPELINES)}
      ${sel('book', 'Book', { everyone: 'Everyone', mine: 'My deals' })}
      ${sel('industry', 'Industry', { '': 'All industries', ...Object.fromEntries(INDUSTRY_NAMES.map((n) => [n, n])) })}
      ${sel('reached', 'Reached', REACHED)}
    </div>

    ${low && high && low !== high
      ? `<p class="q-headline"><b>${low.el}</b> is the gap: established on ${low.pct}% of the ${pipeWord}deals that answered, against ${high.pct}% for ${high.el}.</p>`
      : '<p class="q-headline">Not enough answered deals to compare.</p>'}

    <div class="stat-row q-cards">
      ${tallies.map((t) => {
        const total = t.yes + t.no + t.unclear || 1;
        return `<div class="stat">
          <span>${t.el}</span>
          <b>${t.pct == null ? '—' : `${t.pct}%`}</b>
          <div class="q-bar" role="img" aria-label="${t.yes} established, ${t.no} not established, ${t.unclear} written but not an answer">
            <i class="yes" style="width:${(t.yes / total) * 100}%"></i><i class="no" style="width:${(t.no / total) * 100}%"></i><i class="unclear" style="width:${(t.unclear / total) * 100}%"></i>
          </div>
          <small>${t.yes} yes · ${t.no} no · ${t.unclear} no answer</small>
          <small class="it">${t.prose} read from prose</small>
        </div>`;
      }).join('')}
    </div>
    <div class="q-legend">
      <span><i class="yes"></i>established</span><span><i class="no"></i>not established</span><span><i class="unclear"></i>written, but not an answer</span>
      <span>Percentages are of the deals that answered either way.</span>
    </div>

    <h3 class="h2 q-h">By rep</h3>
    <p class="section-desc" style="max-width:860px">An element is counted only when its line opens with a yes or a no. The last column counts deals where it does not, which leaves them out of every rate above. A rep with a number there has written the qualification, not skipped it.</p>
    <div class="table-wrap">
      <table class="data q-table">
        <thead><tr><th>Rep</th><th class="r">Qualified</th>${BANT.map((b) => `<th class="r">${b}</th>`).join('')}<th class="r">Needs a verdict</th></tr></thead>
        <tbody>
          ${reps.length ? reps.map(({ r, d }) => {
            const n = d.filter((x) => BANT.some((b) => x.answers[b].v === 'unclear')).length;
            return `<tr><td>${r}</td><td class="r muted">${d.length}</td>${BANT.map((b) => rateCell(d, b)).join('')}<td class="r">${n ? `<span class="q-count">${n}</span>` : ''}</td></tr>`;
          }).join('') : '<tr><td colspan="7" class="empty-row">No deals match.</td></tr>'}
        </tbody>
      </table>
    </div>

    <h3 class="h2 q-h">By state</h3>
    <div class="table-wrap">
      <table class="data q-table">
        <thead><tr><th>State</th><th class="r">Qualified</th>${BANT.map((b) => `<th class="r">${b}</th>`).join('')}</tr></thead>
        <tbody>
          ${states.length ? states.map(({ i, d }) => `<tr><td>${i}</td><td class="r muted">${d.length}</td>${BANT.map((b) => rateCell(d, b)).join('')}</tr>`).join('') : '<tr><td colspan="6" class="empty-row">No deals match.</td></tr>'}
        </tbody>
      </table>
    </div>
    <p class="mx-foot">Fewer than ${SMALL} deals shows the count instead of a percentage.</p>
  `;

  el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => { ui[s.dataset.f] = s.value; renderQualification(el, { search }); }));
}
