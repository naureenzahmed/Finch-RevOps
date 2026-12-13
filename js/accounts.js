import { ACCOUNTS } from './data.js';
import { STAGE_RANK, stageHtml, committeeHtml, activityText, historyHtml, companyCell, matchesSearch } from './shared.js';
import { NO_FILTERS, filterBar, matchesFilters, bindFilters } from './accountFilters.js';
import { whyHtml } from './why.js';

const ui = { ...NO_FILTERS, limit: 50 };

// Lets other pages open All Accounts on a particular set, clearing any filters left from before.
export function setAccountsFilter(filter) {
  Object.assign(ui, NO_FILTERS, { limit: 50 }, filter);
}

function filtered(search) {
  return ACCOUNTS.filter((a) => matchesFilters(a, ui) && matchesSearch(a, search)).sort((x, y) => STAGE_RANK[x.stage] - STAGE_RANK[y.stage]
    || (x.activity ? x.activity.daysAgo : 99) - (y.activity ? y.activity.daysAgo : 99)
    || y.points - x.points);
}

export function renderAccounts(el, { search }) {
  const rows = filtered(search);

  el.innerHTML = `
    <h1>All Accounts</h1>
    ${whyHtml('accounts')}
    <p class="lede">${ACCOUNTS.length.toLocaleString()} accounts in the target list with at least one contact.</p>
    ${filterBar(ui)}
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
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += 50; redraw(); });
  bindFilters(el, ui, { onChange: () => { ui.limit = 50; redraw(); }, rows, filename: 'accounts.csv' });
}
