import { ACCOUNTS, ACCOUNT_BY_ID, UNLINKED, NO_CONTACT, SIZES, slotById, committee, fitOf } from './data.js';
import { load, save } from './store.js';
import { STAGE_RANK, activityText, downloadCsv } from './shared.js';
import { renderSequencing } from './sequencing.js';
import { whyHtml } from './why.js';
import { companyLink } from './companyPanel.js';

const TABS = {
  linked: {
    label: 'Already in HubSpot',
  },
  oneRole: {
    label: 'Missing one role',
    desc: 'These accounts have two of the three committee roles. Finding one person completes the committee, so they come next.',
  },
  none: {
    label: 'No contacts at all',
    desc: 'On the target list with nobody mapped. These take the most work to fill, so they come last.',
  },
};
const ui = { tab: 'linked', limit: 50, open: { enrichment: false, sequencing: true } };

const STAGE_PTS = { Hot: 40, Engaged: 30, Aware: 20, Unaware: 0 };
const priority = (a) => STAGE_PTS[a.stage] + SIZES.indexOf(a.size) * 5 + (a.activity ? 20 : 0);
const slotName = (s) => s.label.replace(',', '');

function rowsFor(tab, mem, search) {
  const hit = (...xs) => !search || xs.some((x) => x.toLowerCase().includes(search));
  if (tab === 'linked') {
    return UNLINKED.filter((u) => !mem.linked[u.id]).map((u) => ({ u, a: ACCOUNT_BY_ID.get(u.accountId), s: slotById(u.slotId) }))
      .filter(({ u, a }) => hit(u.name, a.name))
      .map((r) => ({ ...r, p: priority(r.a) + (r.u.engaged ? 10 : 0) }))
      .sort((x, y) => y.p - x.p || x.a.name.localeCompare(y.a.name, undefined, { numeric: true }));
  }
  if (tab === 'oneRole') {
    return ACCOUNTS.map((a) => ({ a, c: committee(a) }))
      .filter(({ c }) => c.filter((r) => r.state === 'gap').length === 1)
      .filter(({ a }) => hit(a.name))
      .map((r) => ({ ...r, p: priority(r.a) }))
      .sort((x, y) => y.p - x.p || STAGE_RANK[x.a.stage] - STAGE_RANK[y.a.stage]);
  }
  return NO_CONTACT.filter((a) => hit(a.name, a.domain))
    .sort((x, y) => SIZES.indexOf(y.size) - SIZES.indexOf(x.size));
}

// The owners shown in the Enrichment tables, taking turns down each list. An account keeps the same
// owner in every tab, after a search and in the CSV. Other pages still use the owners in data.js.
const OWNERS = ['Meg Richards', 'Kelly Jacques', 'Dougall Hamilton', 'Kyle Winter', 'Cam Krystkowiak'];
let owners;
function ownerOf(account) {
  if (!owners) {
    owners = new Map();
    for (const tab of Object.keys(TABS)) {
      for (const row of rowsFor(tab, { linked: {} }, '')) {
        const { id } = row.a || row;
        if (!owners.has(id)) owners.set(id, OWNERS[owners.size % OWNERS.length]);
      }
    }
  }
  return owners.get(account.id);
}

// Two collapsible sections. Each draws itself, and stays open or closed while you move around.
export function renderEnrichment(el, { search, toast }) {
  const section = (key, title) => `
    <details class="sec" data-sec="${key}" ${ui.open[key] || (key === 'enrichment' && search) ? 'open' : ''}>
      <summary><span class="caret" aria-hidden="true">▶</span><h2>${title}</h2></summary>
      <div class="sec-body"></div>
    </details>`;
  el.innerHTML = `
    <h1>Enrichment and Sequencing</h1>
    ${whyHtml('enrichment')}
    ${section('enrichment', 'Enrichment')}
    ${section('sequencing', 'Sequencing')}`;
  const body = (key) => el.querySelector(`[data-sec="${key}"] .sec-body`);
  drawEnrichment(body('enrichment'), { search, toast });
  renderSequencing(body('sequencing'), { toast });
  // Remember only what was clicked; a search opens Enrichment just for as long as it lasts.
  el.querySelectorAll('[data-sec] > summary').forEach((s) => s.addEventListener('click', () => {
    ui.open[s.parentElement.dataset.sec] = !s.parentElement.open;
  }));
}

function drawEnrichment(el, { search, toast }) {
  const mem = load();
  mem.linked = mem.linked || {};
  const counts = Object.fromEntries(Object.keys(TABS).map((t) => [t, rowsFor(t, mem, '').length]));
  const rows = rowsFor(ui.tab, mem, search);

  el.innerHTML = `
    <div class="stat-row three" role="tablist" aria-label="What is missing">
      ${Object.entries(TABS).map(([k, t]) => `
        <button class="stat stat-tab ${k === ui.tab ? 'on' : ''}" type="button" role="tab" aria-selected="${k === ui.tab}" data-tab="${k}">
          <span>${t.label}</span><b>${counts[k].toLocaleString()}</b>
        </button>`).join('')}
    </div>
    ${TABS[ui.tab].desc ? `<div class="note-box">${TABS[ui.tab].desc}</div>` : ''}
    <button class="btn" type="button" data-export style="margin:22px 0 18px">Export CSV</button>
    <div class="table-wrap">
      <table class="data">${table(rows)}</table>
      ${rows.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-more>Show ${Math.min(50, rows.length - ui.limit)} more</button></div>` : ''}
    </div>
  `;

  const redraw = () => drawEnrichment(el, { search, toast });
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { ui.tab = b.dataset.tab; ui.limit = 50; redraw(); }));
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += 50; redraw(); });
  el.querySelectorAll('[data-link]').forEach((b) => b.addEventListener('click', () => {
    // Loaded again, since the weekly run further down saves to the same place.
    const now = load();
    now.linked = { ...now.linked, [b.dataset.link]: true };
    save(now);
    toast(`Linked ${b.dataset.who} to ${b.dataset.acct} (sample data, not written to HubSpot)`);
    redraw();
  }));
  el.querySelectorAll('[data-find]').forEach((b) => b.addEventListener('click', () => toast(`Looking for ${b.dataset.find} (sample data)`)));
  el.querySelector('[data-export]').addEventListener('click', () => exportRows(rows));
}

function table(rows) {
  const slice = rows.slice(0, ui.limit);
  if (ui.tab === 'linked') {
    return `<thead><tr><th>Priority</th><th>Account</th><th>Person already in HubSpot</th><th>Slot it fills</th><th>Why now</th><th>Owner</th><th></th></tr></thead>
      <tbody>${slice.length ? slice.map(({ u, a, s, p }) => `
        <tr>
          <td class="prio">${p}</td>
          <td><span class="co"><b>${companyLink(a.name)}</b><span>${a.size}</span></span></td>
          <td><span class="co"><b>${u.name}</b><span>${u.title}</span></span></td>
          <td><span class="chip grey tiny">${slotName(s)}</span></td>
          <td class="muted small">${u.engaged ? `engaged in the last 30 days, would fill the ${slotName(s).toLowerCase()}` : `would fill the ${slotName(s).toLowerCase()}`}</td>
          <td>${ownerOf(a)}</td>
          <td><button class="btn mini" type="button" data-link="${u.id}" data-who="${u.name}" data-acct="${a.name}">Link</button></td>
        </tr>`).join('') : empty(7, 'Everyone the classifier found is linked.')}</tbody>`;
  }
  if (ui.tab === 'oneRole') {
    return `<thead><tr><th>Priority</th><th>Account</th><th>Missing</th><th>Stage</th><th>Why now</th><th>Owner</th><th></th></tr></thead>
      <tbody>${slice.length ? slice.map(({ a, c, p }) => {
        const gap = c.find((r) => r.state === 'gap');
        return `<tr>
          <td class="prio">${p}</td>
          <td><span class="co"><b>${companyLink(a.name)}</b><span>${a.area} · ${a.size}</span></span></td>
          <td><span class="role gap">${gap.short} · ${gap.name}</span></td>
          <td><span class="badge ${a.stage} tiny">${a.stage}</span></td>
          <td class="muted small">${activityText(a) || 'None yet'}</td>
          <td>${ownerOf(a)}</td>
          <td><button class="btn mini" type="button" data-find="a ${gap.name} at ${a.name}">Find contacts</button></td>
        </tr>`;
      }).join('') : empty(7, 'No account is one role short.')}</tbody>`;
  }
  return `<thead><tr><th>Account</th><th>Practice area</th><th>Best fit</th><th>Size</th><th>Owner</th><th></th></tr></thead>
    <tbody>${slice.length ? slice.map((a) => `
      <tr>
        <td><span class="co"><b>${companyLink(a.name)}</b><span>${a.domain}</span></span></td>
        <td>${a.area}</td>
        <td>${fitOf(a).name}</td>
        <td>${a.size}</td>
        <td>${ownerOf(a)}</td>
        <td><button class="btn mini" type="button" data-find="contacts at ${a.name}">Find contacts</button></td>
      </tr>`).join('') : empty(6, 'Every target account has someone mapped.')}</tbody>`;
}

const empty = (cols, msg) => `<tr><td colspan="${cols}" class="empty-row">${msg}</td></tr>`;

function exportRows(rows) {
  if (ui.tab === 'linked') {
    downloadCsv('enrichment-already-in-hubspot.csv', ['Priority', 'Account', 'Size', 'Person', 'Title', 'Slot it fills', 'Owner'],
      rows.map(({ u, a, s, p }) => [p, a.name, a.size, u.name, u.title, slotName(s), ownerOf(a)]));
  } else if (ui.tab === 'oneRole') {
    downloadCsv('enrichment-missing-one-role.csv', ['Priority', 'Account', 'Practice area', 'Size', 'Missing', 'Stage', 'Owner'],
      rows.map(({ a, c, p }) => [p, a.name, a.area, a.size, c.find((r) => r.state === 'gap').name, a.stage, ownerOf(a)]));
  } else {
    downloadCsv('enrichment-no-contacts.csv', ['Account', 'Domain', 'Practice area', 'Best fit', 'Size', 'Owner'],
      rows.map((a) => [a.name, a.domain, a.area, fitOf(a).name, a.size, ownerOf(a)]));
  }
}
