import { ACCOUNTS, ME, isoDate } from './data.js';
import { activityText, gapCount, howBuilt, furthestRank, matchesSearch } from './shared.js';

const ui = { book: 'mine', limit: 50 };

export function renderReengagement(el, { search }) {
  const all = ACCOUNTS.filter((a) => a.history && a.activity);
  const rows = all
    .filter((a) => (ui.book === 'all' || a.owner === ME) && matchesSearch(a, search))
    .sort((x, y) => furthestRank(y) - furthestRank(x) || x.activity.daysAgo - y.activity.daysAgo);

  el.innerHTML = `
    <h1>Team Re-engagement</h1>
    <p class="lede">Accounts that evaluated us, did not buy, and are engaging again.</p>
    <div class="seg" role="group" aria-label="Whose accounts">
      <button type="button" data-book="mine" class="${ui.book === 'mine' ? 'on' : ''}" aria-pressed="${ui.book === 'mine'}">My accounts</button>
      <button type="button" data-book="all" class="${ui.book === 'all' ? 'on' : ''}" aria-pressed="${ui.book === 'all'}">All accounts</button>
    </div>
    <div style="height:22px"></div>
    ${howBuilt('They evaluated us and did not buy. The reason it stopped is the opening, and it is not the cold one. Clients and accounts with a live deal are hidden: an account back in an open deal is already being worked, and one that signed is not a reopening.')}
    <div class="table-wrap" style="margin-top:24px">
      <table class="data">
        <thead><tr><th>Account</th><th>Got as far as</th><th>Why it stopped</th><th>Doing now</th><th class="r">Gaps</th><th>Owner</th></tr></thead>
        <tbody>
          ${rows.length ? rows.slice(0, ui.limit).map((a) => `
            <tr>
              <td><b>${a.name}</b> <span class="muted">${a.industry} · ${a.size}</span></td>
              <td><span class="chip teal tiny">${a.history.furthest}</span></td>
              <td class="muted">${a.history.lost}${a.history.lostDate ? `<br>${isoDate(a.history.lostDate)}` : ''}</td>
              <td class="muted">${activityText(a)}</td>
              <td class="r">${gapCount(a)}</td>
              <td class="muted">${a.owner}</td>
            </tr>`).join('') : '<tr><td colspan="6" class="empty-row">No accounts are re-engaging right now.</td></tr>'}
        </tbody>
      </table>
      ${rows.length > ui.limit ? '<div class="table-foot"><button class="btn" type="button" data-more>Show 50 more</button></div>' : ''}
    </div>
  `;

  const redraw = () => renderReengagement(el, { search });
  el.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', () => { ui.book = b.dataset.book; ui.limit = 50; redraw(); }));
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += 50; redraw(); });
}
