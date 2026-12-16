import { committee } from './data.js';
import { rng } from './rng.js';
import { openDialog } from './queueDialogs.js';

// The "Enrich with Clay" pop-up on Accounts: the enrichments Clay usually offers, grouped by what they find.
// SAMPLE DATA: how often each one finds something is made up, but it is the same every time for each
// account, and nothing is sent to Clay or HubSpot.

// per says what one lookup is for: each company, each person we have, or each committee role nobody fills.
// credits is the cost of one lookup, and odds is how often it finds something.
const GROUPS = [
  { name: 'Find people', items: [
    { key: 'roles', label: 'People for missing committee roles', desc: 'A decision maker, buyer or influencer where we have nobody', per: 'role', credits: 3, odds: 0.7, on: true },
    { key: 'titles', label: 'More people by job title', desc: 'Partners, case managers and intake leads at the firm', per: 'company', credits: 3, odds: 0.75 },
    { key: 'jobchange', label: 'Job changes', desc: 'Who has moved to a new role or a new firm', per: 'person', credits: 1, odds: 0.15 },
  ] },
  { name: 'Contact details', items: [
    { key: 'email', label: 'Work email', desc: 'Tries one data provider after another until one finds it', per: 'person', credits: 2, odds: 0.85, on: true },
    { key: 'verify', label: 'Email check', desc: 'Whether an email will reach the inbox', per: 'person', credits: 1, odds: 0.92, on: true },
    { key: 'mobile', label: 'Mobile phone', desc: 'Tries one data provider after another', per: 'person', credits: 4, odds: 0.5 },
    { key: 'direct', label: 'Work phone', desc: 'Direct line or main office number', per: 'person', credits: 3, odds: 0.45 },
    { key: 'personal', label: 'Personal email', desc: 'Only where it is allowed', per: 'person', credits: 2, odds: 0.4 },
  ] },
  { name: 'Person profile', items: [
    { key: 'linkedin', label: 'LinkedIn profile', desc: 'The profile link for each person', per: 'person', credits: 1, odds: 0.8, on: true },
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
const PER = { company: 'law firm', person: 'person', role: 'missing role' };

const plural = (n, word, many = `${word}s`) => `${n.toLocaleString()} ${n === 1 ? word : many}`;
const unitsOf = (a, per) => (per === 'company' ? 1 : per === 'person' ? a.people.length : committee(a).filter((r) => r.state === 'gap').length);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// scopes is a list of { key, label, accounts } to choose from; onDone gets what was found.
export function openEnrich(scopes, onDone) {
  let scope = scopes.find((s) => s.accounts.length) || scopes[0];
  const item = (i) => `
    <label class="en-item" data-text="${`${i.label} ${i.desc}`.toLowerCase()}">
      <input type="checkbox" value="${i.key}" ${i.on ? 'checked' : ''} />
      <span><b>${i.label}</b><small>${i.desc}</small></span>
      <em>${i.credits} credit${i.credits === 1 ? '' : 's'} per ${PER[i.per]}</em>
    </label>
    ${i.ask ? `<input class="q-input en-ask" type="text" value="Do they handle medical records requests in-house?" aria-label="The question to ask about each law firm" ${i.on ? '' : 'hidden'} />` : ''}`;

  const { dlg, ready } = openDialog({
    title: 'Enrich with Clay',
    who: 'Find the people, contact details and firm facts we are missing, and add them to HubSpot',
    wide: true,
    go: 'Add to HubSpot',
    body: `
      <div class="en-step">
        <h3><span>1</span>Accounts to enrich</h3>
        <div class="en-scopes">${scopes.map((s) => `
          <label class="q-option"><input type="radio" name="scope" value="${s.key}" ${s === scope ? 'checked' : ''} ${s.accounts.length ? '' : 'disabled'} />
            <span><b>${s.label}</b><small>${plural(s.accounts.length, 'account')} · ${plural(s.accounts.reduce((n, a) => n + a.people.length, 0), 'person', 'people')}</small></span></label>`).join('')}
        </div>
      </div>

      <div class="en-step">
        <div class="en-step-head">
          <h3><span>2</span>What to find</h3>
          <input class="q-input en-search" type="search" placeholder="Search enrichments" aria-label="Search enrichments" />
        </div>
        <div class="en-groups">${GROUPS.map((g) => `
          <fieldset class="en-group" data-group="${g.name}">
            <legend>${g.name}</legend>
            <button class="link-btn en-all" type="button" data-all="${g.name}">Select all</button>
            ${g.items.map(item).join('')}
          </fieldset>`).join('')}
        </div>
        <p class="en-none" hidden>No enrichment matches.</p>
      </div>

      <div class="en-step">
        <h3><span>3</span>Settings</h3>
        <div class="en-settings">
          <label class="en-select"><span>When HubSpot already has a value</span>
            <select class="select"><option>Only fill empty fields</option><option>Replace it with what Clay finds</option></select></label>
          <label class="en-check"><input type="checkbox" checked /> Add people Clay finds as new HubSpot contacts</label>
          <label class="en-check"><input type="checkbox" checked /> Only charge credits for what is found</label>
        </div>
      </div>

      <div class="en-summary">
        <div><b class="en-total"></b><small class="en-detail"></small></div>
        <button class="btn dark" type="button" data-run>Run enrichment</button>
      </div>
      <div class="en-bar" hidden><span></span></div>
      <div class="en-results" hidden></div>
      <small class="q-hint">Sample data. Nothing is sent to Clay or HubSpot, and the results are made up.</small>`,
    onContinue: () => onDone(summary),
  });

  let summary = null;
  const picked = () => [...dlg.querySelectorAll('.en-item input:checked')].map((x) => BY_KEY[x.value]);
  const lookups = (i) => scope.accounts.reduce((n, a) => n + unitsOf(a, i.per), 0);
  const total = dlg.querySelector('.en-total');
  const detail = dlg.querySelector('.en-detail');
  const run = dlg.querySelector('[data-run]');

  const estimate = () => {
    const list = picked();
    const n = list.reduce((s, i) => s + lookups(i), 0);
    const credits = list.reduce((s, i) => s + lookups(i) * i.credits, 0);
    total.textContent = list.length ? `Up to ${credits.toLocaleString()} credits` : 'Pick at least one enrichment';
    detail.textContent = list.length ? `${plural(list.length, 'enrichment')} for ${plural(scope.accounts.length, 'account')}, ${plural(n, 'lookup')}` : '';
    run.disabled = !list.length || !scope.accounts.length;
    dlg.querySelectorAll('[data-all]').forEach((b) => {
      const boxes = [...dlg.querySelectorAll(`[data-group="${b.dataset.all}"] .en-item input`)];
      b.textContent = boxes.every((x) => x.checked) ? 'Clear' : 'Select all';
    });
    dlg.querySelector('.en-ask').hidden = !dlg.querySelector('.en-item [value="question"]').checked;
  };

  dlg.addEventListener('change', (e) => {
    if (e.target.name === 'scope') scope = scopes.find((s) => s.key === e.target.value);
    estimate();
  });
  dlg.querySelectorAll('[data-all]').forEach((b) => b.addEventListener('click', () => {
    const boxes = [...dlg.querySelectorAll(`[data-group="${b.dataset.all}"] .en-item input`)];
    const on = !boxes.every((x) => x.checked);
    boxes.forEach((x) => { x.checked = on; });
    estimate();
  }));
  dlg.querySelector('.en-search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    dlg.querySelectorAll('.en-item').forEach((x) => { x.hidden = Boolean(q) && !x.dataset.text.includes(q); });
    dlg.querySelectorAll('.en-group').forEach((g) => { g.hidden = ![...g.querySelectorAll('.en-item')].some((x) => !x.hidden); });
    dlg.querySelector('.en-none').hidden = [...dlg.querySelectorAll('.en-group')].some((g) => !g.hidden);
  });
  // Enter in a text box would send the form.
  dlg.querySelectorAll('.en-search, .en-ask').forEach((x) => x.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); }));
  estimate();

  run.addEventListener('click', async () => {
    const list = picked();
    const accounts = scope.accounts;
    dlg.querySelectorAll('.en-step input, .en-step select, .en-step button').forEach((x) => { x.disabled = true; });
    run.disabled = true;
    const bar = dlg.querySelector('.en-bar');
    bar.hidden = false;
    const tally = Object.fromEntries(list.map((i) => [i.key, { tried: 0, found: 0 }]));
    for (let k = 0; k < accounts.length; k++) {
      const a = accounts[k];
      for (const i of list) {
        for (let u = 0; u < unitsOf(a, i.per); u++) {
          tally[i.key].tried += 1;
          if (rng(`clay-${a.id}-${i.key}-${u}`)() < i.odds) tally[i.key].found += 1;
        }
      }
      bar.firstElementChild.style.width = `${((k + 1) / accounts.length) * 100}%`;
      total.textContent = `Enriching ${(k + 1).toLocaleString()} of ${plural(accounts.length, 'account')}…`;
      detail.textContent = '';
      await wait(Math.max(12, 2500 / accounts.length)); // about two and a half seconds, however many accounts
      if (!dlg.open) return;
    }
    const found = list.reduce((s, i) => s + tally[i.key].found, 0);
    const credits = list.reduce((s, i) => s + tally[i.key].found * i.credits, 0);
    const results = dlg.querySelector('.en-results');
    results.hidden = false;
    results.innerHTML = `
      <table class="en-table">
        <thead><tr><th>Enrichment</th><th>Looked for</th><th>Found</th><th>Fill rate</th></tr></thead>
        <tbody>${GROUPS.map((g) => {
          const rows = g.items.filter((i) => tally[i.key]);
          return rows.length ? `<tr class="en-gr"><td colspan="4">${g.name}</td></tr>${rows.map((i) => {
            const t = tally[i.key];
            const pct = t.tried ? Math.round((t.found / t.tried) * 100) : 0;
            return `<tr><td>${i.label}</td><td>${t.tried.toLocaleString()}</td><td><b>${t.found.toLocaleString()}</b></td><td>${t.tried ? `<span class="en-rate"><i style="width:${pct}%"></i></span>${pct}%` : 'N/A'}</td></tr>`;
          }).join('')}` : '';
        }).join('')}</tbody>
      </table>`;
    total.textContent = `Found ${found.toLocaleString()} details, using ${credits.toLocaleString()} credits`;
    detail.textContent = `For ${plural(accounts.length, 'account')}. Add them to HubSpot, or close to leave HubSpot as it is.`;
    summary = { found, credits, accounts: accounts.length };
    ready(found > 0);
  });
}
