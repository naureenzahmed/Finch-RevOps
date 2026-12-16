import { ACCOUNTS, ACCOUNT_BY_ID, ME, bestContact, committee, fitOf } from './data.js';
import { load, save } from './store.js';
import { STAGE_RANK, stageHtml, activityText, historyHtml, companyCell, matchesSearch } from './shared.js';
import { STATUSES, statusOf } from './accountStatus.js';
import { whyHtml } from './why.js';
import { anonName } from './names.js';
import { NO_FILTERS, filterBar, isFiltered, matchesFilters, bindFilters } from './accountFilters.js';
import { analyticsBox, bindAnalytics } from './analytics.js';
import { openCommitteeRole } from './queueDialogs.js';
import { actionsHtml, bindActions, isSnoozed, runAction } from './leadActions.js';
import { openEnrich } from './enrichDialog.js';

const ui = { ...NO_FILTERS, book: 'mine', limit: 25, coldLimit: 25 };

// The two views of this page. Each keeps its own analytics chat, since the answers come from different accounts.
const BOOKS = {
  mine: { label: 'My Accounts', top: 'Your top accounts', count: 'Accounts in your book', from: 'in your book', file: 'my-accounts.csv', chat: [], draft: '' },
  all: { label: 'All Accounts', top: 'Top accounts', count: 'Accounts on the target list', from: 'on the target list', file: 'all-accounts.csv', chat: [], draft: '' },
};

const ROLE_NAMES = { dm: 'Decision Maker', buyer: 'Buyer', inf: 'Influencer' };
const roleKey = (p) => p.slotId.split('-').pop();

const coverage = (a) => committee(a).filter((r) => r.state !== 'gap').length;

// How this page shows a person: a made-up name with their job title.
const shown = (p) => ({ ...p, name: anonName(p.id) });

// Whoever fills a role, a direct match before a fallback, or undefined when it is empty.
const memberFor = (a, key) => a.people.filter((p) => roleKey(p) === key).sort((x, y) => x.fallback - y.fallback)[0];

const committeePills = (a) => `<span class="committee">${committee(a).map((r) => `<button type="button" class="role ${r.state === 'gap' ? 'gap' : 'filled'}" data-role="${a.id}|${r.key}" aria-haspopup="dialog" title="${r.state === 'gap' ? 'Nobody found yet' : 'See who this is'}">${ROLE_NAMES[r.key]}</button>`).join('')}</span>`;

const statusSelect = (a, mem) => {
  const now = statusOf(a, mem);
  return `<select class="select mini ma-status ${now ? '' : 'none'}" data-status="${a.id}" aria-label="Status of ${a.name}">
    ${['', ...STATUSES].map((s) => `<option value="${s}" ${s === now ? 'selected' : ''}>${s || 'No status'}</option>`).join('')}</select>`;
};

const warm = (a) => a.stage !== 'Unaware';
const cold = (a) => !warm(a);

// Warm accounts missing someone from their buying committee.
const gapsOf = (a) => committee(a).filter((r) => r.state === 'gap');
const needsEnrichment = (a) => warm(a) && gapsOf(a).length > 0;

// Every list on this page uses the same table.
// All Accounts also has the practice area, size and owner, since those differ from one account to the next.
const accountTable = (accounts, mem, none) => `
          <table class="data">
            <thead><tr><th>Law firm</th>${ui.book === 'all' ? '<th>Practice area</th><th>Size</th><th>Owner</th>' : ''}<th>Best fit</th><th>Stage</th><th>Status</th><th>Why now</th><th>Best contact</th><th>Buying Committee</th><th>History</th><th>Enrollment</th></tr></thead>
            <tbody>
              ${accounts.map((a) => {
                const p = shown(bestContact(a));
                return `<tr>
                  <td>${companyCell(a)}</td>
                  ${ui.book === 'all' ? `<td>${a.area}</td><td class="nowrap">${a.size}</td><td class="nowrap">${a.owner}</td>` : ''}
                  <td><span title="${fitOf(a).why}">${fitOf(a).name}</span></td>
                  <td>${stageHtml(a)}</td>
                  <td>${statusSelect(a, mem)}</td>
                  <td class="muted">${activityText(a) || 'None yet'}</td>
                  <td><span class="co"><b class="n">${p.name}</b><span>${p.title}${p.fallback ? ' <span class="role fallback">Fallback</span>' : ''}</span></span></td>
                  <td>${committeePills(a)}</td>
                  <td>${historyHtml(a)}</td>
                  <td><div class="actions">${actionsHtml(a, p, mem, { small: true })}</div></td>
                </tr>`;
              }).join('') || `<tr><td colspan="${ui.book === 'all' ? 12 : 9}" class="empty-row">${none}</td></tr>`}
            </tbody>
          </table>`;

// For links from other pages that lead to My Accounts, whichever view was open last.
export function goToMyAccounts() {
  Object.assign(ui, NO_FILTERS, { book: 'mine', limit: 25, coldLimit: 25 });
  location.hash = '#sales-accounts';
}

export function renderAccounts(el, { search, toast }) {
  const mem = load();
  const view = BOOKS[ui.book];
  const book = ACCOUNTS.filter((a) => (ui.book === 'all' || a.owner === ME) && a.people.length); // the numbers and analytics use all of it, the filters only change the tables
  const none = isFiltered(ui) || search ? 'No accounts match.' : null;
  const ranked = book
    .filter((a) => matchesFilters(a, ui, mem) && !isSnoozed(mem, a.id) && (matchesSearch(a, search) || a.people.some((p) => anonName(p.id).toLowerCase().includes(search))))
    .sort((x, y) => STAGE_RANK[x.stage] - STAGE_RANK[y.stage]
      || (y.activity ? 30 - y.activity.daysAgo : -1) - (x.activity ? 30 - x.activity.daysAgo : -1)
      || coverage(y) - coverage(x)
      || y.points - x.points);
  const coldLeads = ranked.filter(cold);
  const warmGaps = book.filter(needsEnrichment);
  const snoozedN = book.filter((a) => isSnoozed(mem, a.id)).length;

  el.innerHTML = `
    <h1>Accounts</h1>
    ${whyHtml('accounts')}
    <div class="seg" role="group" aria-label="Whose accounts">
      ${Object.entries(BOOKS).map(([key, b]) => `<button type="button" data-book="${key}" class="${ui.book === key ? 'on' : ''}" aria-pressed="${ui.book === key}">${b.label}</button>`).join('')}
    </div>
    ${analyticsBox(view)}

    <div class="stat-row">
      <div class="stat"><span>${view.count}</span><b>${book.length.toLocaleString()}</b><small>With at least one contact</small></div>
      <div class="stat"><span>Aware or above</span><b>${book.filter(warm).length}</b><small>Scored here, not in HubSpot</small></div>
      <div class="stat"><span>Cold leads</span><b>${book.filter(cold).length.toLocaleString()}</b><small>Still at the Unaware stage</small></div>
      <div class="stat"><span>Warm accounts with information gaps</span><b>${warmGaps.length}</b><small>Need enrichment</small></div>
    </div>

    ${filterBar(ui, { owners: ui.book === 'all' })}
    <div class="ma-layout">
      <section data-list="top">
        <div class="ma-head">
          <div>
            <h2 class="h2">${view.top}</h2>
            <p class="section-desc">Click a role in the Buying Committee to see who it is. A dashed outline means nobody has been found yet.</p>
          </div>
          <button class="btn dark" type="button" data-enrich>Enrich</button>
        </div>
        <div class="table-wrap">
          ${accountTable(ranked.slice(0, ui.limit), mem, 'No accounts match.')}
          ${ranked.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-more>Show 25 more</button></div>` : ''}
        </div>
        ${snoozedN ? `<p class="snoozed">${snoozedN} account${snoozedN === 1 ? '' : 's'} snoozed · <button class="link-btn" type="button" data-unsnooze>Bring ${snoozedN === 1 ? 'it' : 'them'} back</button></p>` : ''}
      </section>

      <section data-list="cold">
        <h2 class="h2">Cold leads</h2>
        <p class="section-desc">Accounts still at the Unaware stage, with the most recent activity first.</p>
        <div class="table-wrap">
          ${accountTable(coldLeads.slice(0, ui.coldLimit), mem, none || 'No cold leads.')}
          ${coldLeads.length > ui.coldLimit ? `<div class="table-foot"><button class="btn" type="button" data-more-cold>Show 25 more</button></div>` : ''}
        </div>
      </section>
    </div>
  `;

  const redraw = () => renderAccounts(el, { search, toast });
  el.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', () => {
    ui.book = b.dataset.book;
    ui.owner = ''; // My Accounts has no owner filter
    ui.limit = ui.coldLimit = 25;
    redraw();
    el.querySelector(`[data-book="${ui.book}"]`).focus();
  }));
  el.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => {
    const [id, key] = b.dataset.role.split('|');
    const a = ACCOUNT_BY_ID.get(id);
    const member = memberFor(a, key);
    const p = member && shown(member);
    openCommitteeRole(a, ROLE_NAMES[key], p, member === bestContact(a), (act) => runAction(act, a, p, { mem, toast, redraw }));
  }));
  bindFilters(el, ui, { onChange: () => { ui.limit = ui.coldLimit = 25; redraw(); }, rows: ranked, filename: view.file, mem });
  el.querySelectorAll('[data-status]').forEach((s) => s.addEventListener('change', () => {
    const a = ACCOUNT_BY_ID.get(s.dataset.status);
    // An account can be in both tables, so the focus goes back to the one that was used.
    const list = s.closest('section').dataset.list;
    mem.status = { ...mem.status, [a.id]: s.value };
    save(mem);
    toast(s.value ? `${a.name} moved to ${s.value}` : `${a.name} has no status`);
    redraw();
    el.querySelector(`[data-list="${list}"] [data-status="${a.id}"]`)?.focus();
  }));
  bindAnalytics(el, view, { accounts: book, from: view.from, redraw });
  bindActions(el, {
    mem, toast, redraw, personFor: (a) => shown(bestContact(a)),
    doneText: (a) => `${a.name} marked done`,
  });
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += 25; redraw(); });
  el.querySelector('[data-more-cold]')?.addEventListener('click', () => { ui.coldLimit += 25; redraw(); });
  // Enrich works on the accounts in the list above, as filtered.
  el.querySelector('[data-enrich]').addEventListener('click', () => openEnrich([
    { key: 'gaps', label: 'Warm accounts with information gaps', accounts: ranked.filter(needsEnrichment) },
    { key: 'shown', label: 'The accounts shown on the page', accounts: ranked.slice(0, ui.limit) },
    { key: 'all', label: `Every account in ${view.label}${isFiltered(ui) || search ? ', as filtered' : ''}`, accounts: ranked },
  ], (s) => toast(`${s.found.toLocaleString()} new details for ${s.accounts.toLocaleString()} ${s.accounts === 1 ? 'account' : 'accounts'} added to HubSpot (sample data, nothing sent)`)));
  el.querySelector('[data-unsnooze]')?.addEventListener('click', () => { book.forEach((a) => delete mem.snoozed[a.id]); save(mem); redraw(); });
}
