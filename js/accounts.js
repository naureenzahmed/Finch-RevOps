import { ACCOUNTS, INDUSTRY_NAMES, SIZES, STAGES, REPS, committee } from './data.js';
import { STAGE_RANK, stageHtml, committeeHtml, activityText, historyHtml, historyShort, howBuilt, companyCell, matchesSearch, downloadCsv } from './shared.js';
import { whyHtml } from './why.js';

const COVERAGE = { full: 'Full committee', gap: 'Has a gap', nodm: 'No decision maker' };
const ENGAGEMENT = { active: 'Active in 30 days', quiet: 'No recent activity' };
const NO_FILTERS = { industry: '', size: '', stage: '', owner: '', coverage: '', engagement: '', q: '', limit: 50 };
const ui = { ...NO_FILTERS };

// Lets other pages open All Accounts on a particular set, clearing any filters left from before.
export function setAccountsFilter(filter) {
  Object.assign(ui, NO_FILTERS, filter);
}

function filtered(search) {
  const q = ui.q.trim().toLowerCase();
  return ACCOUNTS.filter((a) => {
    const c = committee(a);
    return (!ui.industry || a.industry === ui.industry)
      && (!ui.size || a.size === ui.size)
      && (!ui.stage || a.stage === ui.stage)
      && (!ui.owner || a.owner === ui.owner)
      && (!ui.coverage
        || (ui.coverage === 'full' && c.every((r) => r.state !== 'gap'))
        || (ui.coverage === 'gap' && c.some((r) => r.state === 'gap'))
        || (ui.coverage === 'nodm' && c[0].state === 'gap'))
      && (!ui.engagement || (ui.engagement === 'active') === !!a.activity)
      && matchesSearch(a, q) && matchesSearch(a, search);
  }).sort((x, y) => STAGE_RANK[x.stage] - STAGE_RANK[y.stage]
    || (x.activity ? x.activity.daysAgo : 99) - (y.activity ? y.activity.daysAgo : 99)
    || y.points - x.points);
}

export function renderAccounts(el, { search }) {
  const rows = filtered(search);
  const sel = (key, all, options) => `
    <select class="select small-sq" data-f="${key}" aria-label="${all}">
      <option value="">${all}</option>
      ${options.map(([v, l]) => `<option value="${v}" ${ui[key] === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select>`;
  const pairs = (arr) => arr.map((v) => [v, v]);

  el.innerHTML = `
    <h1>All Accounts</h1>
    ${whyHtml('accounts')}
    <p class="lede">${ACCOUNTS.length.toLocaleString()} accounts in the target list with at least one contact.</p>
    ${howBuilt('Stage is this app’s own score, worked out from visits and email activity. Accounts are ranked by that stage, then by what each one has actually done with our email in the last 30 days, then by committee coverage. Clients and accounts with a live deal are hidden. Lost deals are still here.')}
    <div class="filters" style="margin-top:22px">
      ${sel('industry', 'All industries', pairs(INDUSTRY_NAMES))}
      ${sel('size', 'All sizes', pairs(SIZES))}
      ${sel('stage', 'All stages', pairs(STAGES))}
      ${sel('owner', 'All owners', pairs(REPS))}
      ${sel('coverage', 'Any coverage', Object.entries(COVERAGE))}
      ${sel('engagement', 'Any engagement', Object.entries(ENGAGEMENT))}
      <input class="text-input" type="search" data-q placeholder="Name or domain" aria-label="Name or domain" value="${ui.q.replace(/"/g, '&quot;')}" />
      <button class="btn" type="button" data-export>Export CSV</button>
    </div>
    <p class="section-desc">Committee: DM decision maker, B buyer, I influencer. Filled, fallback and gap are shown on each. ${rows.length.toLocaleString()} shown.</p>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Company</th><th>Industry</th><th>Size</th><th>Stage</th><th>Top signal</th><th>Committee</th><th>Owner</th><th>History</th></tr></thead>
        <tbody>
          ${rows.length ? rows.slice(0, ui.limit).map((a) => `
            <tr>
              <td>${companyCell(a)}</td>
              <td>${a.industry}</td>
              <td>${a.size}</td>
              <td>${stageHtml(a)}</td>
              <td>${activityText(a) || '<span class="dash">—</span>'}</td>
              <td>${committeeHtml(a)}</td>
              <td>${a.owner}</td>
              <td>${historyHtml(a)}</td>
            </tr>`).join('') : '<tr><td colspan="8" class="empty-row">No accounts match these filters.</td></tr>'}
        </tbody>
      </table>
      ${rows.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-more>Show ${Math.min(50, rows.length - ui.limit)} more</button></div>` : ''}
    </div>
  `;

  const redraw = () => renderAccounts(el, { search });
  el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => { ui[s.dataset.f] = s.value; ui.limit = 50; redraw(); }));
  const q = el.querySelector('[data-q]');
  q.addEventListener('input', () => {
    ui.q = q.value;
    ui.limit = 50;
    redraw();
    const again = el.querySelector('[data-q]');
    again.focus();
    again.setSelectionRange(again.value.length, again.value.length);
  });
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += 50; redraw(); });
  el.querySelector('[data-export]').addEventListener('click', () => downloadCsv('accounts.csv',
    ['Company', 'Domain', 'Industry', 'Size', 'Stage', 'Points', 'Top signal', 'Committee', 'Owner', 'History'],
    rows.map((a) => [a.name, a.domain, a.industry, a.size, a.stage, a.points, activityText(a) || '',
      committee(a).map((r) => `${r.short}:${r.state}`).join(' '), a.owner,
      a.history ? `${historyShort(a.history)}, ${a.history.furthest}` : ''])));
}
