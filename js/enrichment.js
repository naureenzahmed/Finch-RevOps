import { ACCOUNTS, ACCOUNT_BY_ID, UNLINKED, NO_CONTACT, SIZES, slotById, committee, fitOf, noEmail } from './data.js';
import { load, save } from './store.js';
import { STAGE_RANK, activityText, downloadCsv } from './shared.js';
import { renderSequencing } from './sequencing.js';
import { whyHtml } from './why.js';
import { companyLink } from './companyPanel.js';
import { openEnrich, dockEnrich, gapCredits } from './enrichDialog.js';

const TABS = {
  linked: {
    label: 'Already in HubSpot',
  },
  oneRole: {
    label: 'Missing a role, email, LinkedIn',
    desc: 'These accounts are missing one of the three committee roles, and some are also missing an email or LinkedIn profile for the people we have. Filling those in completes the committee, so they come next.',
  },
  none: {
    label: 'No contacts at all',
    desc: 'On the target list with nobody mapped. These take the most work to fill, so they come last.',
  },
};
const ui = { tab: 'linked', limit: 50, open: { enrichment: false, sequencing: true }, picked: new Set(), find: { oneRole: new Set(['roles', 'email', 'linkedin']), none: new Set(['roles', 'people', 'contact']) } };
// picked: ids of the law firms ticked for Clay. find: what to look for on each tab in CLAY below.

const FIRM_BY_ID = new Map([...ACCOUNTS, ...NO_CONTACT].map((a) => [a.id, a]));
const firmOf = (row) => row.a || row;

const STAGE_PTS = { Hot: 40, Engaged: 30, Aware: 20, Unaware: 0 };
const priority = (a) => STAGE_PTS[a.stage] + SIZES.indexOf(a.size) * 5 + (a.activity ? 20 : 0);
// What Clay can look for on the tabs that have their own box for it. keys are the Clay enrichments that find it,
// at says whether an account needs it, and needs is for what only works once Clay has found somebody.
const hasGap = (a) => committee(a).some((r) => r.state === 'gap');
const CLAY = {
  oneRole: {
    title: 'Enrich What’s Missing with Clay', toc: 'Enrich What’s Missing', go: 'Enrich what’s missing',
    options: {
      roles: { label: 'Committee role', desc: 'Find a decision maker, buyer or influencer', keys: ['roles'], at: hasGap },
      email: { label: 'Email', desc: 'Find a work email for the people we have', keys: ['email'], at: (a) => a.people.some(noEmail) },
      linkedin: { label: 'LinkedIn', desc: 'Find a profile for the people we have', keys: ['linkedin'], at: (a) => a.people.some((p) => !p.linkedin) },
    },
  },
  none: {
    title: 'Find Contacts with Clay', toc: 'Find Contacts', go: 'Find contacts',
    options: {
      roles: { label: 'Role', desc: 'Find a decision maker, buyer and influencer', keys: ['roles'], at: hasGap },
      people: { label: 'People', desc: 'Find people by job title. Type the exact roles in the Clay panel', keys: ['titles'], at: () => true },
      contact: { label: 'Contact details', desc: 'Find an email, work phone and LinkedIn for whoever Clay finds', keys: ['email', 'direct', 'linkedin'], at: () => true, needs: ['roles', 'people'] },
    },
  },
};
const missingDetails = (a) => ['email', 'linkedin'].filter((k) => CLAY.oneRole.options[k].at(a)).map((k) => CLAY.oneRole.options[k].label);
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
  // The Clay panel is always open beside the table on the tabs in CLAY. It is kept apart, so that ticking a law
  // firm, which draws the table again, leaves it as it was.
  body('enrichment').innerHTML = '<div class="clay-main"></div><aside class="clay-dock" aria-label="Clay Enrichment"></aside>';
  drawEnrichment(body('enrichment').firstElementChild, { search, toast, dock: {} });
  renderSequencing(body('sequencing'), { toast });
  // Remember only what was clicked; a search opens Enrichment just for as long as it lasts.
  el.querySelectorAll('[data-sec] > summary').forEach((s) => s.addEventListener('click', () => {
    ui.open[s.parentElement.dataset.sec] = !s.parentElement.open;
  }));
}

function drawEnrichment(el, { search, toast, dock }) {
  const mem = load();
  mem.linked = mem.linked || {};
  const counts = Object.fromEntries(Object.keys(TABS).map((t) => [t, rowsFor(t, mem, '').length]));
  const rows = rowsFor(ui.tab, mem, search);

  const shown = [...new Set(rows.slice(0, ui.limit).map((r) => firmOf(r).id))];
  const n = ui.picked.size;

  el.innerHTML = `
    <h3 class="h2 clay-title" data-toc="Clay Enrichment">Clay Enrichment</h3>
    <p class="section-desc clay-desc">Click anywhere on a law firm’s row to enrich it with Clay. To enrich a few together, tick their boxes first.</p>
    <div class="clay-bar">
      <span aria-live="polite">${n ? `<b>${n.toLocaleString()}</b> law firm${n === 1 ? '' : 's'} picked` : 'No law firms picked yet'}</span>
      ${n ? '<button class="link-btn" type="button" data-clay-clear>Clear</button>' : ''}
      <button class="btn dark" type="button" data-clay ${n ? '' : 'disabled'}>Enrich with Clay</button>
    </div>
    <div class="stat-row three" role="tablist" aria-label="What is missing">
      ${Object.entries(TABS).map(([k, t]) => `
        <button class="stat stat-tab ${k === ui.tab ? 'on' : ''}" type="button" role="tab" aria-selected="${k === ui.tab}" data-tab="${k}">
          <span>${t.label}</span><b>${counts[k].toLocaleString()}</b>
        </button>`).join('')}
    </div>
    ${CLAY[ui.tab] ? clayBox(rows) : TABS[ui.tab].desc ? `<div class="note-box">${TABS[ui.tab].desc}</div>` : ''}
    <button class="btn" type="button" data-export style="margin:22px 0 18px">Export CSV</button>
    <div class="table-wrap">
      <table class="data">${table(rows)}</table>
      ${rows.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-more>Show ${Math.min(50, rows.length - ui.limit)} more</button></div>` : ''}
    </div>
  `;

  const redraw = () => drawEnrichment(el, { search, toast, dock });
  // Ticking a box draws this again, so the keyboard goes back to the same box.
  const pick = (ids, on, back) => { ids.forEach((id) => (on ? ui.picked.add(id) : ui.picked.delete(id))); redraw(); el.querySelector(back)?.focus({ preventScroll: true }); };
  el.querySelectorAll('[data-pick]').forEach((x, i) => x.addEventListener('change', () => {
    pick([x.dataset.pick], x.checked);
    el.querySelectorAll('[data-pick]')[i]?.focus({ preventScroll: true });
  }));
  const every = el.querySelector('[data-pick-all]');
  every.checked = shown.length > 0 && shown.every((id) => ui.picked.has(id));
  every.indeterminate = !every.checked && shown.some((id) => ui.picked.has(id));
  every.disabled = !shown.length;
  every.addEventListener('change', () => pick(shown, every.checked, '[data-pick-all]'));
  el.querySelector('[data-clay-clear]')?.addEventListener('click', () => pick([...ui.picked], false, '[data-pick-all]'));
  const added = (s) => {
    toast(`${s.found.toLocaleString()} new detail${s.found === 1 ? '' : 's'} for ${s.accounts.toLocaleString()} law firm${s.accounts === 1 ? '' : 's'} added to HubSpot (sample data, nothing sent)`);
    ui.picked.clear();
    redraw();
  };
  const enrich = (accounts, keys) => openEnrich([{ key: 'picked', label: 'Picked', accounts }], added, { side: true, keys });
  const aside = el.nextElementSibling;
  el.parentElement.classList.toggle('docked', Boolean(CLAY[ui.tab]));
  dock.rows = rows;
  if (dock.tab !== ui.tab) {
    dock.tab = ui.tab;
    aside.replaceChildren();
    dock.panel = CLAY[ui.tab] && dockEnrich(aside, () => ({
      accounts: chosen().length ? clayFirms(dock.rows) : inScope(dock.rows),
      ticked: dock.rows.some((x) => ui.picked.has(firmOf(x).id)),
      keys: clayKeys(),
    }), added);
  } else dock.panel?.update();
  // The button in the box above the table runs the panel, so it shows what the panel would cost.
  const showCost = () => {
    const cost = aside.querySelector('.en-total')?.textContent, at = el.querySelector('[data-cost]');
    if (at && cost?.startsWith('Up to ')) at.textContent = cost.slice(6);
  };
  aside.oninput = aside.onchange = aside.onclick = showCost;
  if (aside.offsetParent) showCost();
  el.querySelector('[data-clay]').addEventListener('click', () => enrich([...ui.picked].map((id) => FIRM_BY_ID.get(id))));
  el.querySelectorAll('[data-find-what]').forEach((x) => x.addEventListener('change', () => {
    ui.find[ui.tab][x.checked ? 'add' : 'delete'](x.dataset.findWhat);
    redraw();
    el.querySelector(`[data-find-what="${x.dataset.findWhat}"]`).focus({ preventScroll: true });
  }));
  el.querySelector('[data-clay-find]')?.addEventListener('click', () => {
    if (aside.offsetParent) dock.panel.run(); // no room for it on a phone, so there it is a pop-up
    else enrich(clayFirms(rows), clayKeys());
  });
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

// The box above the table on those tabs, for the law firms ticked in the table, or all of them if none are.
const inScope = (rows) => { const all = rows.map(firmOf), ticked = all.filter((a) => ui.picked.has(a.id)); return ticked.length ? ticked : all; };
const works = (o) => !o.needs || o.needs.some((k) => ui.find[ui.tab].has(k));
const chosen = () => Object.entries(CLAY[ui.tab].options).filter(([k, o]) => ui.find[ui.tab].has(k) && works(o)).map(([, o]) => o);
const clayKeys = () => chosen().flatMap((o) => o.keys);
const clayFirms = (rows) => inScope(rows).filter((a) => chosen().some((o) => o.at(a)));
function clayBox(rows) {
  const { title, toc, go, options } = CLAY[ui.tab];
  const scope = inScope(rows), firms = clayFirms(rows);
  const some = scope.length < rows.length;
  const count = (n) => `${n.toLocaleString()} law firm${n === 1 ? '' : 's'}`;
  return `
    <section class="miss-box" aria-labelledby="miss-title">
      <h3 class="h2" id="miss-title" data-toc="${toc}">${title}</h3>
      <p class="section-desc">${TABS[ui.tab].desc}</p>
      <div class="miss-options">${Object.entries(options).map(([k, o]) => `
        <label class="q-option"><input type="checkbox" data-find-what="${k}" ${ui.find[ui.tab].has(k) && works(o) ? 'checked' : ''} ${works(o) ? '' : 'disabled'} />
          <span><b>${o.label}</b><small>${o.desc}</small><small>${works(o) ? `Missing at ${count(scope.filter(o.at).length)}` : `Tick ${o.needs.map((n) => options[n].label).join(' or ')} first`}</small></span></label>`).join('')}
      </div>
      <div class="miss-foot">
        <span aria-live="polite">${firms.length ? `<b>${count(firms.length)}</b>${some ? ' you ticked' : ''}, up to <span data-cost>${gapCredits(firms, clayKeys()).toLocaleString()} credits</span>` : chosen().length ? 'Nothing is missing here' : 'Pick what to find'}</span>
        <button class="btn dark" type="button" data-clay-find ${firms.length ? '' : 'disabled'}>${go}</button>
      </div>
    </section>`;
}

const PICK_ALL = '<th class="pick"><label><input type="checkbox" data-pick-all aria-label="Pick every law firm shown" /></label></th>';
const rowStart = (a) => `<tr class="firm-row" data-firm="${a.name}">
          <td class="pick"><label><input type="checkbox" data-pick="${a.id}" aria-label="Pick ${a.name}" ${ui.picked.has(a.id) ? 'checked' : ''} /></label></td>`;

function table(rows) {
  const slice = rows.slice(0, ui.limit);
  if (ui.tab === 'linked') {
    return `<thead><tr>${PICK_ALL}<th>Priority</th><th>Account</th><th>Person already in HubSpot</th><th>Slot it fills</th><th>Why now</th><th>Owner</th><th></th></tr></thead>
      <tbody>${slice.length ? slice.map(({ u, a, s, p }) => `
        ${rowStart(a)}
          <td class="prio">${p}</td>
          <td><span class="co"><b>${companyLink(a.name)}</b><span>${a.size}</span></span></td>
          <td><span class="co"><b>${u.name}</b><span>${u.title}</span></span></td>
          <td><span class="chip grey tiny">${slotName(s)}</span></td>
          <td class="muted small">${u.engaged ? `engaged in the last 30 days, would fill the ${slotName(s).toLowerCase()}` : `would fill the ${slotName(s).toLowerCase()}`}</td>
          <td>${a.owner}</td>
          <td><button class="btn mini" type="button" data-link="${u.id}" data-who="${u.name}" data-acct="${a.name}">Link</button></td>
        </tr>`).join('') : empty(8, 'Everyone the classifier found is linked.')}</tbody>`;
  }
  if (ui.tab === 'oneRole') {
    return `<thead><tr>${PICK_ALL}<th>Priority</th><th>Account</th><th>Missing</th><th>Stage</th><th>Why now</th><th>Owner</th><th></th></tr></thead>
      <tbody>${slice.length ? slice.map(({ a, c, p }) => {
        const gap = c.find((r) => r.state === 'gap');
        return `${rowStart(a)}
          <td class="prio">${p}</td>
          <td><span class="co"><b>${companyLink(a.name)}</b><span>${a.area} · ${a.size}</span></span></td>
          <td><span class="missing">${[`${gap.short} · ${gap.name}`, ...missingDetails(a)].map((m) => `<span class="role gap">${m}</span>`).join('')}</span></td>
          <td><span class="badge ${a.stage} tiny">${a.stage}</span></td>
          <td class="muted small">${activityText(a) || 'None yet'}</td>
          <td>${a.owner}</td>
          <td><button class="btn mini" type="button" data-find="a ${gap.name} at ${a.name}">Find contacts</button></td>
        </tr>`;
      }).join('') : empty(8, 'No account is one role short.')}</tbody>`;
  }
  return `<thead><tr>${PICK_ALL}<th>Account</th><th>Practice area</th><th>Best fit</th><th>Size</th><th>Owner</th><th></th></tr></thead>
    <tbody>${slice.length ? slice.map((a) => `
      ${rowStart(a)}
        <td><span class="co"><b>${companyLink(a.name)}</b><span>${a.domain}</span></span></td>
        <td>${a.area}</td>
        <td>${fitOf(a).name}</td>
        <td>${a.size}</td>
        <td>${a.owner}</td>
        <td><button class="btn mini" type="button" data-find="contacts at ${a.name}">Find contacts</button></td>
      </tr>`).join('') : empty(7, 'Every target account has someone mapped.')}</tbody>`;
}

const empty = (cols, msg) => `<tr><td colspan="${cols}" class="empty-row">${msg}</td></tr>`;

function exportRows(rows) {
  if (ui.tab === 'linked') {
    downloadCsv('enrichment-already-in-hubspot.csv', ['Priority', 'Account', 'Size', 'Person', 'Title', 'Slot it fills', 'Owner'],
      rows.map(({ u, a, s, p }) => [p, a.name, a.size, u.name, u.title, slotName(s), a.owner]));
  } else if (ui.tab === 'oneRole') {
    downloadCsv('enrichment-missing-role-email-linkedin.csv', ['Priority', 'Account', 'Practice area', 'Size', 'Missing', 'Stage', 'Owner'],
      rows.map(({ a, c, p }) => [p, a.name, a.area, a.size, [c.find((r) => r.state === 'gap').name, ...missingDetails(a)].join(', '), a.stage, a.owner]));
  } else {
    downloadCsv('enrichment-no-contacts.csv', ['Account', 'Domain', 'Practice area', 'Best fit', 'Size', 'Owner'],
      rows.map((a) => [a.name, a.domain, a.area, fitOf(a).name, a.size, a.owner]));
  }
}
