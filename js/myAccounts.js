import { ACCOUNTS, ME, bestContact, committee } from './data.js';
import { load, save } from './store.js';
import { STAGE_RANK, stageHtml, committeeHtml, activityText, historyHtml, howBuilt, companyCell, matchesSearch } from './shared.js';
import { whyHtml } from './why.js';
import { companyLink } from './companyPanel.js';

const ui = { limit: 25 };

const coverage = (a) => committee(a).filter((r) => r.state !== 'gap').length;
const movedUp = (a) => a.prevStage && STAGE_RANK[a.stage] < STAGE_RANK[a.prevStage];
const warm = (a) => a.stage !== 'Unaware';

export function renderMyAccounts(el, { search, toast }) {
  const mem = load();
  mem.snoozedAccounts = mem.snoozedAccounts || {};
  const book = ACCOUNTS.filter((a) => a.owner === ME && a.people.length);
  const ranked = book
    .filter((a) => !mem.snoozedAccounts[a.id] && matchesSearch(a, search))
    .sort((x, y) => STAGE_RANK[x.stage] - STAGE_RANK[y.stage]
      || (y.activity ? 30 - y.activity.daysAgo : -1) - (x.activity ? 30 - x.activity.daysAgo : -1)
      || coverage(y) - coverage(x)
      || y.points - x.points);
  const moved = book.filter(movedUp);
  const warmGaps = book.filter((a) => warm(a) && committee(a).some((r) => r.state === 'gap'));
  const snoozedN = book.filter((a) => mem.snoozedAccounts[a.id]).length;

  el.innerHTML = `
    <h1>My Accounts</h1>
    ${whyHtml('myAccounts')}
    <p class="lede">Your book, the ones that have engaged first.</p>
    ${howBuilt('Stage is this app’s own score, worked out from visits and email activity. Accounts are ranked by that stage, then by what each one has actually done with our email in the last 30 days, then by committee coverage. Accounts with no contacts are hidden. Clients and accounts with a live deal are also hidden: a client replies because we are running their events, and an account with a live deal already has a rep in the conversation. Neither is a prospecting signal. Lost deals are still here.')}

    <div class="stat-row">
      <div class="stat"><span>accounts in your book</span><b>${book.length.toLocaleString()}</b><small>with at least one contact</small></div>
      <div class="stat"><span>aware or above</span><b>${book.filter(warm).length}</b><small>scored here, not in HubSpot</small></div>
      <div class="stat"><span>moved up in 15 days</span><b>${moved.length}</b><small>reasons to reach out now</small></div>
      <div class="stat"><span>warm accounts with gaps</span><b>${warmGaps.length}</b><small>need contacts before calling</small></div>
    </div>

    <div class="ma-layout">
      <section>
        <h2 class="h2">Your top accounts</h2>
        <p class="section-desc">Committee: DM decision maker, B buyer, I influencer. Filled, fallback and gap are shown on each.</p>
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Company</th><th>Stage</th><th>Why now</th><th>Best contact</th><th>Committee</th><th>History</th><th><span class="sr">Snooze</span></th></tr></thead>
            <tbody>
              ${ranked.length ? ranked.slice(0, ui.limit).map((a) => {
                const p = bestContact(a);
                return `<tr>
                  <td>${companyCell(a)}</td>
                  <td>${stageHtml(a)}</td>
                  <td class="muted">${activityText(a) || '—'}</td>
                  <td><span class="co"><b class="n">${p.name}</b><span>${p.title}${p.fallback ? ' <span class="role fallback">fallback</span>' : ''}</span></span></td>
                  <td>${committeeHtml(a)}</td>
                  <td>${historyHtml(a)}</td>
                  <td><select class="select small" data-snooze="${a.id}" aria-label="Snooze ${a.name}">
                    <option value="">Snooze…</option><option value="1">1 day</option><option value="7">1 week</option><option value="30">1 month</option>
                  </select></td>
                </tr>`;
              }).join('') : '<tr><td colspan="7" class="empty-row">No accounts match.</td></tr>'}
            </tbody>
          </table>
          ${ranked.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-more>Show 25 more</button></div>` : ''}
        </div>
        ${snoozedN ? `<p class="snoozed">${snoozedN} snoozed · <button class="link-btn" type="button" data-unsnooze>Bring them back</button></p>` : ''}
      </section>

      <aside>
        <h2 class="h2">Moved up in the last 15 days</h2>
        ${moved.length ? `<div class="side-list">${moved.slice(0, 8).map((a) => `
          <div class="side-item"><div><b>${companyLink(a.name)}</b><span>${a.prevStage} → ${a.stage}</span></div></div>`).join('')}</div>`
          : '<div class="empty-box">No account changed stage in the last 15 days.</div>'}

        <h2 class="h2" style="margin-top:34px">Gaps at warm accounts</h2>
        <div class="side-list">
          ${warmGaps.flatMap((a) => committee(a).filter((r) => r.state === 'gap').map((r) => ({ a, r }))).slice(0, 10).map(({ a, r }) => `
            <div class="side-item">
              <div>${companyLink(a.name)}<span>No ${r.name} found</span></div>
              <button class="btn" type="button" data-find="${a.name}|${r.name}">Find contacts</button>
            </div>`).join('') || '<div class="empty-box">No gaps at warm accounts.</div>'}
        </div>
      </aside>
    </div>
  `;

  const redraw = () => renderMyAccounts(el, { search, toast });
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += 25; redraw(); });
  el.querySelectorAll('[data-snooze]').forEach((s) => s.addEventListener('change', () => {
    if (!s.value) return;
    mem.snoozedAccounts[s.dataset.snooze] = s.value;
    save(mem);
    toast(`Snoozed for ${s.options[s.selectedIndex].text.toLowerCase()}`);
    redraw();
  }));
  el.querySelector('[data-unsnooze]')?.addEventListener('click', () => { mem.snoozedAccounts = {}; save(mem); redraw(); });
  el.querySelectorAll('[data-find]').forEach((b) => b.addEventListener('click', () => {
    const [name, role] = b.dataset.find.split('|');
    toast(`Looking for a ${role} at ${name} (sample data)`);
  }));
}
