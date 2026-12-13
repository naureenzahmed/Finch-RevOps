import { ACCOUNTS, ACCOUNT_BY_ID, ME, bestContact, committee } from './data.js';
import { load, save } from './store.js';
import { STAGE_RANK, stageHtml, activityText, historyHtml, companyCell, matchesSearch } from './shared.js';
import { whyHtml } from './why.js';
import { companyLink } from './companyPanel.js';
import { anonName } from './names.js';
import { openCall, openCampaigns, openCommitteeRole, localIso } from './queueDialogs.js';

const ui = { limit: 25 };

const ROLE_NAMES = { dm: 'Decision Maker', buyer: 'Buyer', inf: 'Influencer' };
const roleKey = (p) => p.slotId.split('-').pop();

const coverage = (a) => committee(a).filter((r) => r.state !== 'gap').length;
// This page shows best contacts with titles from a personal injury law office, by their role in
// the decision. The same person always gets the same one.
const LAW_TITLES = {
  dm: ['Managing Partner', 'Founding Partner', 'Head of Litigation', 'Lead Trial Attorney', 'Director of Operations', 'Senior Partner'],
  buyer: ['Law Firm Administrator', 'Litigation Manager', 'Intake Manager', 'Case Management Director', 'Pre-Litigation Manager'],
  inf: ['Personal Injury Attorney', 'Senior Paralegal', 'Case Manager', 'Legal Assistant', 'Demand Writer', 'Medical Records Specialist'],
};
const lawTitle = (p) => {
  const titles = LAW_TITLES[roleKey(p)];
  return titles[Number(p.id.slice(1)) % titles.length];
};

// How this page shows a person: a made-up name and a law office title.
const shown = (p) => ({ ...p, name: anonName(p.id), title: lawTitle(p) });

// Whoever fills a role, a direct match before a fallback, or undefined when it is empty.
const memberFor = (a, key) => a.people.filter((p) => roleKey(p) === key).sort((x, y) => x.fallback - y.fallback)[0];

const committeePills = (a) => `<span class="committee">${committee(a).map((r) => `<button type="button" class="role ${r.state === 'gap' ? 'gap' : 'filled'}" data-role="${a.id}|${r.key}" aria-haspopup="dialog" title="${r.state === 'gap' ? 'Nobody found yet' : 'See who this is'}">${ROLE_NAMES[r.key]}</button>`).join('')}</span>`;

const movedUp = (a) => a.prevStage && STAGE_RANK[a.stage] < STAGE_RANK[a.prevStage];
const warm = (a) => a.stage !== 'Unaware';

export function renderMyAccounts(el, { search, toast }) {
  const mem = load();
  mem.snoozedAccounts = mem.snoozedAccounts || {};
  const book = ACCOUNTS.filter((a) => a.owner === ME && a.people.length);
  const ranked = book
    .filter((a) => !mem.snoozedAccounts[a.id] && (matchesSearch(a, search) || a.people.some((p) => anonName(p.id).toLowerCase().includes(search))))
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

    <div class="stat-row">
      <div class="stat"><span>accounts in your book</span><b>${book.length.toLocaleString()}</b><small>with at least one contact</small></div>
      <div class="stat"><span>aware or above</span><b>${book.filter(warm).length}</b><small>scored here, not in HubSpot</small></div>
      <div class="stat"><span>moved up in 15 days</span><b>${moved.length}</b><small>reasons to reach out now</small></div>
      <div class="stat"><span>warm accounts with information gaps</span><b>${warmGaps.length}</b><small>needs enrichment</small></div>
    </div>

    <div class="ma-layout">
      <section>
        <h2 class="h2">Your top accounts</h2>
        <p class="section-desc">Click a role in the Buying Committee to see who it is. A dashed outline means nobody has been found yet.</p>
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Company</th><th>Stage</th><th>Why now</th><th>Best contact</th><th>Buying Committee</th><th>History</th><th><span class="sr">Snooze</span></th></tr></thead>
            <tbody>
              ${ranked.length ? ranked.slice(0, ui.limit).map((a) => {
                const p = shown(bestContact(a));
                return `<tr>
                  <td>${companyCell(a)}</td>
                  <td>${stageHtml(a)}</td>
                  <td class="muted">${activityText(a) || '—'}</td>
                  <td><span class="co"><b class="n">${p.name}</b><span>${p.title}${p.fallback ? ' <span class="role fallback">fallback</span>' : ''}</span></span></td>
                  <td>${committeePills(a)}</td>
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
  el.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => {
    const [id, key] = b.dataset.role.split('|');
    const a = ACCOUNT_BY_ID.get(id);
    const member = memberFor(a, key);
    const p = member && shown(member);
    openCommitteeRole(a, ROLE_NAMES[key], p, member === bestContact(a), (act) => {
      if (act === 'call') {
        openCall(a, p, (from) => toast(`Call to ${p.name} from ${from} (sample data, no call placed)`));
        return;
      }
      openCampaigns(act, a, p, (campaign) => {
        // Kept with the Priority Lead List's enrollments, so both pages agree.
        mem.enrolled = mem.enrolled || {};
        mem.enrolled[p.id] = { ...mem.enrolled[p.id], [act]: localIso(new Date()) };
        save(mem);
        toast(`${p.name} enrolled in ${campaign} (sample data, not sent to HubSpot)`);
      });
    });
  }));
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
