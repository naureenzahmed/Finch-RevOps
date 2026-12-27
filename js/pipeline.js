import { REPS, OFFERINGS, fitOf, fmtDate, isoDate, TODAY } from './data.js';
import { ODDS, SIGNED, STATUSES } from './accountStatus.js';
import { load } from './store.js';
import { companyLink } from './companyPanel.js';
import { downloadCsv, matchesSearch } from './shared.js';
import { whyHtml } from './why.js';
import { FIRST_YEAR_SHARE, REFERRAL, SALES_PROCESS } from '../revenue-ops/js/assumptions.js';
import { STUCK_DAYS, WEEK, allDeals, daysBack, expectedLastWeek, moveOf, movedThisWeek } from './deals.js';
import { titleCase } from './titleCase.js';

// Weekly Pipeline: the open deals, their value by stage, what moved this week, what is at risk, and what
// makes a lead an MQL or an SQL. The deals come from the statuses on Accounts (deals.js).

const PAGE = 15;
const ui = { owner: '', offering: '', stage: '', limit: PAGE, riskLimit: PAGE };

const sum = (list, key) => list.reduce((n, d) => n + d[key], 0);
const money = (v) => (Math.abs(v) >= 999500 ? `$${(v / 1e6).toFixed(2)}M` : Math.abs(v) >= 1000 ? `$${Math.round(v / 1000)}k` : `$${Math.round(v)}`);
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const shortDate = (d) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
const ago = (n) => (n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${n} days ago`);

const MOVES = {
  won: { label: 'Won', cls: 'won' },
  forward: { label: 'Moved forward', cls: 'forward' },
  new: { label: 'New deal', cls: 'new' },
  back: { label: 'Moved back', cls: 'back' },
  out: { label: 'Left the pipeline', cls: 'back' },
};

// PROPOSED DEFINITIONS: edit the wording here.
const QUALIFY = [
  {
    name: 'MQL', full: 'Marketing qualified lead',
    lead: 'A law firm that fits us and has shown interest on its own. All three must be true:',
    rules: ['It is a personal injury law firm in the United States', 'We know its practice area and size, so we can match it to an offering', 'In the last 30 days, someone there visited our website, searched for us on Google, or interacted with one of our posts'],
    next: 'A GTM lead reaches out within one working day.',
  },
  {
    name: 'SQL', full: 'Sales qualified lead',
    lead: 'An MQL that a GTM lead has spoken to and accepted. All three must be true:',
    rules: ['We have spoken to a decision maker, buyer, or influencer', 'They have confirmed a need for the offering we matched them to', 'They have confirmed at least one more of budget, authority, or timeline'],
    next: 'The GTM lead books a discovery meeting, and the law firm becomes a deal once it is booked.',
  },
];

// The steps of the sales process on the home page, by the status each one has on Accounts.
const stepName = (status) => SALES_PROCESS[STATUSES.indexOf(status)].name;
const stepLabel = (status) => `${STATUSES.indexOf(status) + 1}. ${stepName(status)}`;

const firmCell = (d) => `<span class="co"><b>${companyLink(d.a.name)}</b><span>${d.a.area}</span></span>`;
const riskChips = (d) => d.risks.map((r) => `<span class="chip bad tiny">${r}</span>`).join(' ');
const more = (key, shown, total) => (total > shown ? `<div class="table-foot"><button class="btn" type="button" data-more="${key}">Show ${Math.min(PAGE, total - shown)} more</button></div>` : '');

// Every step of the sales process. Signed contracts have their own row but are left out of the total, as they are won.
function stageTable(deals) {
  const open = deals.filter((d) => d.open);
  const rows = STATUSES.map((status) => { const list = deals.filter((d) => d.status === status); return { status, list, value: sum(list, 'value'), expected: sum(list, 'expected') }; });
  const max = Math.max(1, ...rows.map((r) => r.value));
  return `
    <div class="table-wrap">
      <table class="data wp-stages">
        <thead><tr><th>Stage</th><th class="r">Deals</th><th class="r">First-year value</th><th class="wp-bar-col"><span class="sr">Chart</span></th><th class="r">Chance of signing</th><th class="r">Expected revenue</th><th class="r">At risk</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr><td>${stepLabel(r.status)}</td><td class="r">${r.list.length}</td><td class="r">${money(r.value)}</td>
            <td class="wp-bar-col"><i class="wp-bar" style="width:${(r.value / max) * 100}%"></i></td>
            <td class="r">${ODDS[r.status] * 100}%</td><td class="r">${money(r.expected)}</td><td class="r">${r.status === SIGNED ? '<span class="dash">N/A</span>' : r.list.filter((d) => d.risks.length).length}</td></tr>`).join('')}
        </tbody>
        <tfoot><tr><td>Total still open</td><td class="r">${open.length}</td><td class="r">${money(sum(open, 'value'))}</td><td class="wp-bar-col"></td><td></td><td class="r">${money(sum(open, 'expected'))}</td><td class="r">${open.filter((d) => d.risks.length).length}</td></tr></tfoot>
      </table>
    </div>`;
}

function movesTable(moved) {
  const order = Object.keys(MOVES);
  const rows = [...moved].sort((x, y) => order.indexOf(moveOf(x)) - order.indexOf(moveOf(y)) || x.days - y.days || y.value - x.value);
  return `
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Law firm</th><th>What happened</th><th>From</th><th>To</th><th class="r">First-year value</th><th>When</th><th>GTM lead</th></tr></thead>
        <tbody>${rows.map((d) => `
          <tr><td>${firmCell(d)}</td><td><span class="chip tiny wp-${MOVES[moveOf(d)].cls}">${MOVES[moveOf(d)].label}</span></td>
            <td class="muted">${d.from || 'None'}</td><td>${d.status || 'No status'}</td><td class="r">${money(d.value)}</td>
            <td class="wp-when">${shortDate(daysBack(d.days))}${d.picked ? ' <span class="muted">(changed on Accounts)</span>' : ''}</td><td class="nowrap">${d.a.owner}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-row">Nothing moved this week.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

function dealTable(list, shown, key, none) {
  return `
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Law firm</th><th>Best fit</th><th>Stage</th><th class="r">Days in stage</th><th class="r">First-year value</th><th class="r">Expected revenue</th><th>At risk</th><th>Last activity</th><th>GTM lead</th></tr></thead>
        <tbody>${list.slice(0, shown).map((d) => `
          <tr><td>${firmCell(d)}</td><td>${fitOf(d.a).name}</td><td>${d.status}</td><td class="r">${d.days}</td><td class="r">${money(d.value)}</td><td class="r">${money(d.expected)}</td>
            <td>${riskChips(d) || '<span class="dash">No</span>'}</td><td class="muted">${d.a.activity ? ago(d.a.activity.daysAgo) : 'None in 30 days'}</td><td class="nowrap">${d.a.owner}</td></tr>`).join('') || `<tr><td colspan="9" class="empty-row">${none}</td></tr>`}
        </tbody>
      </table>
      ${more(key, shown, list.length)}
    </div>`;
}

export function renderPipeline(el, { search }) {
  const deals = allDeals(load()).filter((d) => (!ui.owner || d.a.owner === ui.owner) && (!ui.offering || d.a.offering === ui.offering) && matchesSearch(d.a, search));
  const open = deals.filter((d) => d.open).sort((x, y) => y.value - x.value);
  const moved = movedThisWeek(deals);
  const risky = open.filter((d) => d.risks.length);
  const listed = ui.stage ? deals.filter((d) => d.status === ui.stage).sort((x, y) => y.value - x.value) : open;
  const expected = sum(open, 'expected');
  const change = expected - expectedLastWeek(deals);
  const n = (kind) => moved.filter((d) => moveOf(d) === kind).length;
  const select = (key, label, all, options) => `
    <label class="q-filter"><span>${label}</span>
      <select class="select small-sq" data-f="${key}"><option value="">${all}</option>${options.map(([v, l]) => `<option value="${v}" ${ui[key] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;

  el.innerHTML = `
    <h1>Weekly Pipeline</h1>
    ${whyHtml('pipeline')}
    <div class="q-filters">
      ${select('owner', 'GTM lead', 'Everyone', REPS.map((r) => [r, r]))}
      ${select('offering', 'Offering', 'All offerings', Object.entries(OFFERINGS).map(([k, o]) => [k, o.name]))}
      <span class="wp-week">Week of ${shortDate(daysBack(WEEK - 1))} to ${fmtDate(TODAY)}</span>
    </div>

    <div class="stat-row wp-stats">
      <div class="stat"><span>Open deals</span><b>${open.length}</b><small>Worth ${money(sum(open, 'value'))} in the first year</small></div>
      <div class="stat"><span>Expected revenue</span><b>${money(expected)}</b><small>${Math.round(change) === 0 ? 'No change' : `${change > 0 ? 'Up' : 'Down'} ${money(Math.abs(change))}`} from a week ago</small></div>
      <div class="stat"><span>Moved this week</span><b>${moved.length}</b><small>${[[n('forward'), 'forward'], [n('new'), 'new'], [n('back'), 'back'], [n('won'), 'won'], [n('out'), 'left']].filter(([x]) => x).map(([x, l]) => `${x} ${l}`).join(', ') || 'None'}</small></div>
      <div class="stat"><span>At risk</span><b>${risky.length}</b><small>Worth ${money(sum(risky, 'value'))} in the first year</small></div>
    </div>

    <h2 class="h2 q-h">Value by Stage</h2>
    <p class="section-desc">What the deals at each step would pay us in the first year, and what we expect once the chance of signing is counted. The steps are the sales process on the home page, and signed contracts are not in the total because they are already won.</p>
    ${stageTable(deals)}

    <h2 class="h2 q-h">What Moved This Week</h2>
    <p class="section-desc">Deals that changed stage in the last ${WEEK} days. Changing a status on the Accounts page shows up here too.</p>
    ${movesTable(moved)}

    <h2 class="h2 q-h">What Is at Risk</h2>
    <p class="section-desc">A deal is at risk when it has been in the same stage for more than ${STUCK_DAYS} days, when the law firm went quiet, or when it is at the pricing meeting or later and we have no decision maker.</p>
    ${dealTable(risky, ui.riskLimit, 'riskLimit', 'Nothing is at risk.')}

    <h2 class="h2 q-h">Deals by Step</h2>
    <div class="q-filters">
      ${select('stage', 'Step', 'All open deals', STATUSES.map((s) => [s, stepLabel(s)]))}
      <button class="btn" type="button" data-export>Export CSV</button>
    </div>
    ${dealTable(listed, ui.limit, 'limit', 'No deals match.')}

    <h2 class="h2 q-h">What Counts as an MQL and an SQL</h2>
    <p class="section-desc">Everyone uses the same definitions, so the numbers mean the same thing on every page.</p>
    <div class="wp-defs">
      ${QUALIFY.map((q) => `
      <div class="pf-card wp-def">
        <h3>${q.name} <span>${titleCase(q.full)}</span></h3>
        <p>${q.lead}</p>
        <ul>${q.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
        <p><b>What happens next:</b> ${q.next}</p>
      </div>`).join('')}
    </div>
    <p class="mx-foot">Sample data. Value is the first year at the price on the home page. We assume a new client starts by sending us ${FIRST_YEAR_SHARE * 100}% of its cases, which is the low end for our clients today, and a Referral partner sends ${REFERRAL.sends * 100}%. Expected revenue is that value times the chance of signing, the same as on Performance, which also counts deals already won.</p>
  `;

  const redraw = () => renderPipeline(el, { search });
  el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => {
    ui[s.dataset.f] = s.value;
    ui.limit = PAGE;
    if (s.dataset.f !== 'stage') ui.riskLimit = PAGE;
    redraw();
    el.querySelector(`[data-f="${s.dataset.f}"]`).focus({ preventScroll: true });
  }));
  el.querySelectorAll('[data-more]').forEach((b) => b.addEventListener('click', () => { ui[b.dataset.more] += PAGE; redraw(); }));
  el.querySelector('[data-export]').addEventListener('click', () => downloadCsv(`deals-${isoDate(TODAY)}.csv`,
    ['Law firm', 'Practice area', 'Best fit', 'Stage', 'Days in stage', 'First-year value', 'Chance of signing', 'Expected revenue', 'At risk', 'GTM lead'],
    listed.map((d) => [d.a.name, d.a.area, fitOf(d.a).name, d.status, d.days, d.value, `${ODDS[d.status] * 100}%`, d.expected, d.risks.join(', ') || 'No', d.a.owner])));
}
