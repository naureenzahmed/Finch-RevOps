import { committee, noEmail } from './data.js';
import { rng } from './rng.js';
import { openDialog } from './queueDialogs.js';

// Clay enrichment: the pop-up on Accounts and on Enrichment and Sequencing, and the section in the company
// panel (companyPanel.js). These are the enrichments Clay usually offers, grouped by what they find.
// SAMPLE DATA: how often each one finds something is made up, but it is the same every time for each
// account, and nothing is sent to Clay or HubSpot.

// per says what one lookup is for: each company, each person we have, each committee role nobody fills, or
// each job title typed. want adds the boxes to type them in.
// credits is the cost of one lookup, and odds is how often it finds something. missing is who lacks it.
const GROUPS = [
  { name: 'Find people', items: [
    { key: 'roles', label: 'People for missing committee roles', desc: 'A decision maker, buyer or influencer where we have nobody', per: 'role', credits: 3, odds: 0.7, on: true },
    { key: 'titles', label: 'People by exact role', desc: 'Type the roles you want, or leave it empty for partners, case managers and intake leads', per: 'title', credits: 3, odds: 0.75, want: true },
    { key: 'jobchange', label: 'Job changes', desc: 'Who has moved to a new role or a new firm', per: 'person', credits: 1, odds: 0.15 },
  ] },
  { name: 'Contact details', items: [
    { key: 'email', label: 'Work email', desc: 'Tries one data provider after another until one finds it', per: 'person', credits: 2, odds: 0.85, on: true, missing: noEmail },
    { key: 'verify', label: 'Email check', desc: 'Whether an email will reach the inbox', per: 'person', credits: 1, odds: 0.92, on: true },
    { key: 'mobile', label: 'Mobile phone', desc: 'Tries one data provider after another', per: 'person', credits: 4, odds: 0.5 },
    { key: 'direct', label: 'Work phone', desc: 'Direct line or main office number', per: 'person', credits: 3, odds: 0.45 },
    { key: 'personal', label: 'Personal email', desc: 'Only where it is allowed', per: 'person', credits: 2, odds: 0.4 },
  ] },
  { name: 'Person profile', items: [
    { key: 'linkedin', label: 'LinkedIn profile', desc: 'The profile link for each person', per: 'person', credits: 1, odds: 0.8, on: true, missing: (p) => !p.linkedin },
    { key: 'seniority', label: 'Title, seniority and team', desc: 'From their LinkedIn profile', per: 'person', credits: 1, odds: 0.9 },
    { key: 'location', label: 'Location and time zone', desc: 'So calls and emails land at a good time', per: 'person', credits: 1, odds: 0.9 },
    { key: 'history', label: 'Work history and education', desc: 'Past firms, law schools and how long they have been in the role', per: 'person', credits: 2, odds: 0.8 },
  ] },
  { name: 'Firm profile', items: [
    { key: 'firmo', label: 'Practice areas, size and headquarters', desc: 'The basics, from the firm website and LinkedIn page', per: 'company', credits: 1, odds: 0.97, on: true },
    { key: 'revenue', label: 'Estimated revenue', desc: 'A range, from public sources', per: 'company', credits: 2, odds: 0.7 },
    { key: 'funding', label: 'Bar admissions and offices', desc: 'The states its attorneys can practice in, and where its offices are', per: 'company', credits: 2, odds: 0.5 },
    { key: 'headcount', label: 'Headcount growth by team', desc: 'Whether the attorneys and case staff are growing', per: 'company', credits: 2, odds: 0.75 },
  ] },
  { name: 'Technology and website', items: [
    { key: 'tech', label: 'Tech stack', desc: 'Case management, intake and records software', per: 'company', credits: 2, odds: 0.85 },
    { key: 'traffic', label: 'Website traffic', desc: 'Monthly visits, and how much comes from search', per: 'company', credits: 2, odds: 0.7 },
    { key: 'crawlers', label: 'Client reviews', desc: 'Their rating and number of reviews on Google', per: 'company', credits: 1, odds: 0.95 },
  ] },
  { name: 'Signals', items: [
    { key: 'hiring', label: 'Open jobs for case managers and paralegals', desc: 'A sign they are building the team', per: 'company', credits: 2, odds: 0.55 },
    { key: 'news', label: 'Recent news', desc: 'Verdicts, settlements and press in the last 90 days', per: 'company', credits: 2, odds: 0.6 },
    { key: 'posts', label: 'Recent LinkedIn posts', desc: 'What their buying committee has posted lately', per: 'person', credits: 1, odds: 0.65 },
  ] },
  { name: 'AI research', items: [
    { key: 'question', label: 'Ask a question about each law firm', desc: 'An AI agent reads their website and answers it', per: 'company', credits: 3, odds: 0.8, ask: true },
    { key: 'reason', label: 'A reason to reach out', desc: 'One line for the first email, from everything found', per: 'company', credits: 1, odds: 1 },
  ] },
];
const ITEMS = GROUPS.flatMap((g) => g.items);
const BY_KEY = Object.fromEntries(ITEMS.map((i) => [i.key, i]));
const PER = { company: 'law firm', person: 'person', role: 'missing role', title: 'role' };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// What was last typed for People by exact role. The next panel starts with it, until the page is reloaded.
const typed = { roles: '', place: '' };
const MOST_ROLES = 10;
function rolesIn(text) {
  const all = text.split(',').map((x) => x.trim()).filter(Boolean);
  return all.filter((x, i) => all.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).slice(0, MOST_ROLES);
}

const plural = (n, word, many = `${word}s`) => `${n.toLocaleString()} ${n === 1 ? word : many}`;
// The enrichments that find new people.
const FINDS_PEOPLE = ['roles', 'titles'];
// How many lookups an enrichment takes at an account. With gaps, only for the people who lack it.
// Where we have nobody, the ones for each person are for whoever Clay finds: found, or before a run the most
// that the other enrichments (list) could find. roles are the ones typed.
function unitsOf(a, { per, missing }, { gaps, list, found, roles }) {
  if (per === 'company') return 1;
  if (per === 'title') return roles.length || 1;
  if (per === 'role') return committee(a).filter((r) => r.state === 'gap').length;
  if (!a.people.length) return found ?? list.filter((i) => FINDS_PEOPLE.includes(i.key)).reduce((n, i) => n + unitsOf(a, i, { gaps, list, roles }), 0);
  return (gaps && missing ? a.people.filter(missing) : a.people).length;
}
// What some enrichments (by key) would cost at most for these accounts, looking up only what is missing.
export function gapCredits(accounts, keys) {
  const list = keys.map((k) => BY_KEY[k]);
  const roles = rolesIn(typed.roles);
  return list.reduce((n, i) => n + i.credits * accounts.reduce((m, a) => m + unitsOf(a, i, { gaps: true, list, roles }), 0), 0);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const item = (i, on) => `
    <label class="en-item" data-text="${`${i.label} ${i.desc}`.toLowerCase()}">
      <input type="checkbox" value="${i.key}" ${on ? 'checked' : ''} />
      <span><b>${i.label}</b><small>${i.desc}</small></span>
      <em>${i.credits} credit${i.credits === 1 ? '' : 's'} per ${PER[i.per]}</em>
    </label>
    ${i.ask ? `<input class="q-input en-ask" type="text" value="Do they handle medical records requests in-house?" aria-label="The question to ask about each law firm" ${on ? '' : 'hidden'} />` : ''}
    ${i.want ? `<div class="en-want">
      <label><span>Exact roles</span><input class="q-input" type="text" data-want="roles" maxlength="300" autocomplete="off" value="${esc(typed.roles)}" placeholder="Managing Partner, Intake Manager" /></label>
      <small>Put a comma between roles, up to ${MOST_ROLES}</small>
      <label><span>Location</span><input class="q-input" type="text" data-want="place" maxlength="60" autocomplete="off" value="${esc(typed.place)}" placeholder="Anywhere" /></label>
    </div>` : ''}`;

// What to find, the settings, the Run button and the results. first is the number of the first step,
// and keys the enrichments to start with, if not the usual ones.
const stepsHtml = (first, keys) => `
      <div class="en-step">
        <div class="en-step-head">
          <h3>${first ? `<span>${first}</span>` : ''}What to find</h3>
          <input class="q-input en-search" type="search" placeholder="Search enrichments" aria-label="Search enrichments" />
        </div>
        <div class="en-groups">${GROUPS.map((g) => `
          <fieldset class="en-group" data-group="${g.name}">
            <legend>${g.name}</legend>
            <button class="link-btn en-all" type="button" data-all="${g.name}">Select all</button>
            ${g.items.map((i) => item(i, keys ? keys.includes(i.key) : i.on)).join('')}
          </fieldset>`).join('')}
        </div>
        <p class="en-none" hidden>No enrichment matches.</p>
      </div>

      <div class="en-step">
        <h3>${first ? `<span>${first + 1}</span>` : ''}Settings</h3>
        <div class="en-settings">
          <label class="en-select"><span>When HubSpot already has a value</span>
            <select class="select"><option>Only fill empty fields</option><option>Replace it with what Clay finds</option></select></label>
          <label class="en-check"><input type="checkbox" checked /> Add people Clay finds as new HubSpot contacts</label>
          <label class="en-check"><input type="checkbox" checked /> Only charge credits for what is found</label>
        </div>
      </div>

      <div class="en-summary">
        <div aria-live="polite"><b class="en-total"></b><small class="en-detail"></small></div>
        <button class="btn dark" type="button" data-run>Run enrichment</button>
      </div>
      <div class="en-bar" hidden><span></span></div>
      <div class="en-results" hidden></div>
      <small class="q-hint">Sample data. Nothing is sent to Clay or HubSpot, and the results are made up.</small>`;

// Makes the steps work inside el. accounts() gives the accounts to enrich, and onFound gets what was found.
// With gaps, it only looks up what is missing.
// Returns the function that works out the cost again, for when the accounts change.
function bindSteps(el, accounts, onFound, gaps = false) {
  const picked = () => [...el.querySelectorAll('.en-item input:checked')].map((x) => BY_KEY[x.value]);
  const want = (key) => el.querySelector(`[data-want="${key}"]`).value;
  const lookups = (i, list) => { const roles = rolesIn(want('roles')); return accounts().reduce((n, a) => n + unitsOf(a, i, { gaps, list, roles }), 0); };
  const total = el.querySelector('.en-total');
  const detail = el.querySelector('.en-detail');
  const run = el.querySelector('[data-run]');

  const estimate = () => {
    const list = picked();
    const n = list.reduce((s, i) => s + lookups(i, list), 0);
    const credits = list.reduce((s, i) => s + lookups(i, list) * i.credits, 0);
    total.textContent = list.length ? `Up to ${credits.toLocaleString()} credits` : 'Pick at least one enrichment';
    detail.textContent = list.length ? `${plural(list.length, 'enrichment')} for ${plural(accounts().length, 'account')}, ${plural(n, 'lookup')}` : '';
    run.disabled = !list.length || !accounts().length;
    el.querySelectorAll('[data-all]').forEach((b) => {
      const boxes = [...el.querySelectorAll(`[data-group="${b.dataset.all}"] .en-item input`)];
      b.textContent = boxes.every((x) => x.checked) ? 'Clear' : 'Select all';
    });
    el.querySelector('.en-ask').hidden = !el.querySelector('.en-item [value="question"]').checked;
  };

  el.addEventListener('change', estimate);
  // Typing a role or location also ticks the enrichment that uses it.
  el.querySelectorAll('[data-want]').forEach((x) => x.addEventListener('input', () => {
    typed[x.dataset.want] = x.value;
    if (x.value.trim()) el.querySelector('.en-item [value="titles"]').checked = true;
    estimate();
  }));
  el.querySelectorAll('[data-all]').forEach((b) => b.addEventListener('click', () => {
    const boxes = [...el.querySelectorAll(`[data-group="${b.dataset.all}"] .en-item input`)];
    const on = !boxes.every((x) => x.checked);
    boxes.forEach((x) => { x.checked = on; });
    estimate();
  }));
  el.querySelector('.en-search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    el.querySelectorAll('.en-item').forEach((x) => { x.hidden = Boolean(q) && !x.dataset.text.includes(q); });
    el.querySelector('.en-want').hidden = el.querySelector('.en-item:has([value="titles"])').hidden;
    el.querySelectorAll('.en-group').forEach((g) => { g.hidden = ![...g.querySelectorAll('.en-item')].some((x) => !x.hidden); });
    el.querySelector('.en-none').hidden = [...el.querySelectorAll('.en-group')].some((g) => !g.hidden);
  });
  // Enter in a text box would send the form.
  el.querySelectorAll('.en-search, .en-ask, [data-want]').forEach((x) => x.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); }));
  estimate();

  run.addEventListener('click', async () => {
    const list = picked();
    const all = accounts();
    const roles = rolesIn(want('roles')), place = want('place').trim();
    el.querySelectorAll('.en-step input, .en-step select, .en-step button').forEach((x) => { x.disabled = true; });
    run.disabled = true;
    const pause = Math.max(12, 2500 / all.length); // about two and a half seconds, however many accounts
    const bar = el.querySelector('.en-bar');
    bar.hidden = false;
    bar.offsetWidth; // so the bar starts from empty
    bar.firstElementChild.style.transitionDuration = `${pause}ms`;
    const tally = Object.fromEntries(list.map((i) => [i.key, { tried: 0, found: 0 }]));
    const byRole = roles.map((role) => ({ label: `${role}${place ? ` in ${place}` : ''}`, tried: 0, found: 0 }));
    for (let k = 0; k < all.length; k++) {
      const a = all[k];
      let people = 0; // new ones, found first since those enrichments are at the top of the list
      for (const i of list) {
        const units = unitsOf(a, i, { gaps, list, found: people, roles });
        for (let u = 0; u < units; u++) {
          const role = i.want && byRole[u];
          const counts = role ? [tally[i.key], role] : [tally[i.key]];
          counts.forEach((t) => { t.tried += 1; });
          if (rng(`clay-${a.id}-${i.key}-${role ? role.label.toLowerCase() : u}`)() >= i.odds) continue;
          counts.forEach((t) => { t.found += 1; });
          if (FINDS_PEOPLE.includes(i.key)) people += 1;
        }
      }
      bar.firstElementChild.style.width = `${((k + 1) / all.length) * 100}%`;
      total.textContent = all.length === 1 ? `Enriching ${a.name}…` : `Enriching ${(k + 1).toLocaleString()} of ${plural(all.length, 'account')}…`;
      detail.textContent = '';
      await wait(pause);
      if (!el.isConnected) return; // closed, or opened for another company
    }
    const found = list.reduce((s, i) => s + tally[i.key].found, 0);
    const credits = list.reduce((s, i) => s + tally[i.key].found * i.credits, 0);
    const results = el.querySelector('.en-results');
    results.hidden = false;
    results.innerHTML = `
      <table class="en-table">
        <thead><tr><th>Enrichment</th><th>Looked for</th><th>Found</th><th>Fill rate</th></tr></thead>
        <tbody>${GROUPS.map((g) => {
          const rows = g.items.filter((i) => tally[i.key]);
          return rows.length ? `<tr class="en-gr"><td colspan="4">${g.name}</td></tr>${rows.flatMap((i) => (i.want && byRole.length ? byRole : [{ ...tally[i.key], label: `${i.label}${i.want && place ? ` in ${place}` : ''}` }])).map((t) => {
            const pct = t.tried ? Math.round((t.found / t.tried) * 100) : 0;
            return `<tr><td>${esc(t.label)}</td><td>${t.tried.toLocaleString()}</td><td><b>${t.found.toLocaleString()}</b></td><td>${t.tried ? `<span class="en-rate"><i style="width:${pct}%"></i></span>${pct}%` : 'N/A'}</td></tr>`;
          }).join('')}` : '';
        }).join('')}</tbody>
      </table>`;
    total.textContent = `Found ${plural(found, 'detail')}, using ${plural(credits, 'credit')}`;
    detail.textContent = found ? `For ${plural(all.length, 'account')}. Nothing changes in HubSpot until you add them.` : 'There is nothing to add to HubSpot.';
    onFound({ found, credits, accounts: all.length });
  });
  return estimate;
}

// Once a run has found something, its button adds that to HubSpot instead.
function offerAdd(el, onAdd) {
  const add = el.querySelector('[data-run]').cloneNode(); // without the click that runs it
  add.textContent = 'Add to HubSpot';
  add.disabled = false;
  el.querySelector('[data-run]').replaceWith(add);
  add.addEventListener('click', () => {
    add.disabled = true;
    add.textContent = 'Added';
    el.querySelector('.en-detail').textContent = 'Added to HubSpot (sample data, nothing sent).';
    onAdd?.();
  });
}

const LISTED = 24; // the most law firms named in a panel
const firmList = (accounts) => `<ul class="en-firms">${accounts.slice(0, LISTED).map((a) => `<li>${a.name}</li>`).join('')}${accounts.length > LISTED ? `<li>and ${(accounts.length - LISTED).toLocaleString()} more</li>` : ''}</ul>`;

/* ---------- In a pop-up ---------- */
// scopes is a list of { key, label, accounts } to choose from; onDone gets what was found.
// With side, it opens on the right, and lists the law firms in the only scope instead. With keys, it starts
// with those enrichments and only looks up what is missing.
export function openEnrich(scopes, onDone, { side = false, keys } = {}) {
  let scope = scopes.find((s) => s.accounts.length) || scopes[0];
  let summary = null;
  const { dlg, ready } = openDialog({
    title: side ? 'Clay enrichment' : 'Enrich with Clay',
    who: 'Find the people, contact details and firm facts we are missing, and add them to HubSpot',
    wide: !side,
    side,
    go: 'Add to HubSpot',
    body: `
      <div class="en-step">
        <h3><span>1</span>Accounts to enrich</h3>
        ${side ? firmList(scope.accounts) : `
        <div class="en-scopes">${scopes.map((s) => `
          <label class="q-option"><input type="radio" name="scope" value="${s.key}" ${s === scope ? 'checked' : ''} ${s.accounts.length ? '' : 'disabled'} />
            <span><b>${s.label}</b><small>${plural(s.accounts.length, 'account')} · ${plural(s.accounts.reduce((n, a) => n + a.people.length, 0), 'person', 'people')}</small></span></label>`).join('')}
        </div>`}
      </div>
      ${stepsHtml(2, keys)}`,
    onContinue: () => onDone(summary),
  });
  const estimate = bindSteps(dlg, () => scope.accounts, (s) => { summary = s; ready(s.found > 0); }, Boolean(keys));
  dlg.querySelectorAll('[name="scope"]').forEach((x) => x.addEventListener('change', () => {
    scope = scopes.find((s) => s.key === x.value);
    estimate();
  }));
}

/* ---------- In the company panel ---------- */
export const enrichSection = () => `
    <section class="ci-section ci-enrich" data-part="enrich" aria-labelledby="ci-enrich">
      <h3 id="ci-enrich">Clay enrichment</h3>
      <p class="ci-cases-sub">Use Clay to find the people, contact details and firm facts we are missing, and add them to HubSpot.</p>
      ${stepsHtml()}
    </section>`;

export function bindEnrichSection(el, account) {
  bindSteps(el, () => [account], ({ found }) => {
    if (found) offerAdd(el);
  });
}

/* ---------- Always open, beside the table on Enrichment ---------- */
// Keeps the panel in el in step with the page. now() gives { accounts, ticked, keys }: the law firms to enrich,
// whether somebody ticked them, and the enrichments to start with. onAdd gets what was found.
// Returns { update, run }. update leaves a run alone, and starts over once the law firms or keys change after one.
export function dockEnrich(el, now, onAdd) {
  let state = 'ready'; // then 'running' and 'done'
  let last = {};
  let estimate;
  const sign = ({ accounts, keys }) => ({ firms: accounts.map((a) => a.id).join(), keys: keys.join() });
  const listFirms = ({ accounts, ticked }) => {
    el.querySelector('[data-firms]').innerHTML = ticked ? firmList(accounts)
      : `<p class="en-every"><b>All ${plural(accounts.length, 'law firm')}</b> that need it. Tick some in the table to enrich only those.</p>`;
  };
  const build = () => {
    const next = now();
    state = 'ready';
    last = sign(next);
    el.innerHTML = `
      <div>
        <h3 class="dock-title">Clay enrichment</h3>
        <div class="en-step"><h4><span>1</span>Accounts to enrich</h4><div data-firms></div></div>
        ${stepsHtml(2, next.keys)}
        <button class="link-btn dock-again" type="button" data-again hidden>Start over</button>
      </div>`;
    const inner = el.firstElementChild; // new each time, so an old run stops by itself
    listFirms(next);
    estimate = bindSteps(inner, () => now().accounts, (s) => {
      state = 'done';
      inner.querySelector('[data-again]').hidden = false;
      if (s.found) offerAdd(inner, () => onAdd(s));
    }, true);
    inner.querySelector('[data-run]').addEventListener('click', () => { state = 'running'; });
    inner.querySelector('[data-again]').addEventListener('click', build);
  };
  build();
  return {
    update() {
      if (state === 'running') return;
      const next = now();
      const sig = sign(next);
      if (sig.firms === last.firms && sig.keys === last.keys) return;
      if (state === 'done') { build(); return; }
      if (sig.keys !== last.keys) el.querySelectorAll('.en-item input').forEach((x) => { x.checked = next.keys.includes(x.value); });
      last = sig;
      listFirms(next);
      estimate();
    },
    run() {
      if (state === 'running') return;
      if (state === 'done') build();
      el.querySelector('[data-run]').click();
    },
  };
}
