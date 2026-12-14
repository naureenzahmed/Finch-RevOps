// Incoming users page: who uses Finch the most (user-types.js), then one card per law firm (from the PI law firm profiles
// sheet) with what the firm says about how it runs cases, and a filter bar.
import {
  COMPANIES, DEAL_SIZES, EMPLOYEE_BANDS, STATE_NAMES, WORKFLOW, CASES_PER_EMPLOYEE, countOf, isUnknown, potentialValue,
} from './users-data.js';
import { PRICING } from './assumptions.js';
import { userTypesView, bindUserTypes } from './user-types.js';
import { companyLink } from '../../js/companyPanel.js';

const filters = { q: '', industry: '', state: '', caseType: '', employees: '', deal: '', sort: 'name' };

const opened = new Set(); // the firms that are expanded. They all start out collapsed.

const SORTS = [
  ['name', 'Name'],
  ['employees', 'Employees'],
  ['known', 'Process detail'],
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : Math.round(v / 1000) + 'k');
const date = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const known = (c) => WORKFLOW.filter(([k]) => !isUnknown(c[k])).length;
const stateName = (s) => STATE_NAMES[s] || s;
const shortIndustry = (v) => { const t = v.replace(/^Legal services: /, ''); return t[0].toUpperCase() + t.slice(1); };
const sortedUniq = (list) => [...new Set(list)].sort((a, b) => a.localeCompare(b));

function matches(c) {
  const deal = DEAL_SIZES.find((d) => d.id === filters.deal);
  const emp = EMPLOYEE_BANDS.find((d) => d.id === filters.employees);
  const q = filters.q.trim().toLowerCase();
  return (!q || `${c.company} ${c.website}`.toLowerCase().includes(q))
    && (!filters.industry || c.industry === filters.industry)
    && (!filters.state || c.states.includes(filters.state))
    && (!filters.caseType || c.caseTypes.includes(filters.caseType))
    && (!deal || deal.test(potentialValue(c)))
    && (!emp || emp.test(c.employeesEst));
}

function sorted(list) {
  const by = {
    name: (a, b) => a.company.localeCompare(b.company),
    employees: (a, b) => (b.employeesEst ?? -1) - (a.employeesEst ?? -1) || a.company.localeCompare(b.company),
    known: (a, b) => known(b) - known(a) || a.company.localeCompare(b.company),
  }[filters.sort];
  return [...list].sort(by);
}

const select = (id, label, options, allLabel = 'All') => `
  <label class="f-field">
    <span>${label}</span>
    <select data-filter="${id}">
      ${allLabel ? `<option value="">${allLabel}</option>` : ''}
      ${options.map(([v, t]) => `<option value="${esc(v)}" ${filters[id] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}
    </select>
  </label>`;

function filterBar() {
  const states = sortedUniq(COMPANIES.flatMap((c) => c.states)).sort((a, b) => stateName(a).localeCompare(stateName(b)));
  return `
    <section class="card filter-bar" aria-label="Filter firms">
      <label class="f-field f-search">
        <span>Firm or website</span>
        <input type="search" data-filter="q" value="${esc(filters.q)}" placeholder="Search firms" autocomplete="off" />
      </label>
      ${select('industry', 'Industry', sortedUniq(COMPANIES.map((c) => c.industry)).map((v) => [v, shortIndustry(v)]))}
      ${select('state', 'State', states.map((v) => [v, stateName(v)]))}
      ${select('caseType', 'Case type', sortedUniq(COMPANIES.flatMap((c) => c.caseTypes)).map((v) => [v, v]))}
      ${select('employees', 'Employees', EMPLOYEE_BANDS.map((d) => [d.id, d.label]))}
      ${select('deal', 'Potential / year', DEAL_SIZES.map((d) => [d.id, d.label]))}
      ${select('sort', 'Sort by', SORTS, '')}
    </section>`;
}

function workflowHtml(c) {
  return `
    <ol class="fw-steps">
      ${WORKFLOW.map(([k, label]) => {
        const unknown = isUnknown(c[k]);
        return `
          <li class="${unknown ? 'unknown' : ''}">
            <span class="fw-dot" aria-hidden="true"></span>
            <div><b>${label}</b><p>${esc(c[k])}</p></div>
          </li>`;
      }).join('')}
    </ol>`;
}

// People at these firms are counted by job title, since the firms are real.
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const personHtml = (title, n, starts) => `
  <li>
    <span class="avatar" aria-hidden="true">${n}</span>
    <span class="p-main"><b>${esc(title)}${n > 1 ? 's' : ''}</b><span>${n} ${n > 1 ? 'users' : 'user'}</span></span>
    ${starts == null ? '' : `<span class="p-date">${n > 1 ? 'Start' : 'Starts'} ${inDays(starts)}</span>`}
  </li>`;

function cardHtml(c) {
  const pv = potentialValue(c);
  const n = known(c);
  const isOpen = opened.has(c.company);
  const id = `co-${c.website.replace(/\W/g, '-')}`;
  return `
    <article class="card co-card${isOpen ? ' open' : ''}">
      <header class="co-head">
        <button type="button" class="co-toggle" data-toggle="${esc(c.company)}" aria-expanded="${isOpen}" aria-controls="${id}" aria-label="Details for ${esc(c.company)}"><i aria-hidden="true"></i></button>
        <div class="co-name">
          <h2>${companyLink(c.company)}</h2>
          <a class="co-site" href="https://${esc(c.website)}" target="_blank" rel="noopener noreferrer">${esc(c.website)}</a>
          <p class="co-meta">
            <span>${esc(shortIndustry(c.industry))}</span>
            <span>HQ ${esc(c.hq)}</span>
            ${c.states.length > 1 ? `<span>${c.states.length} ${c.states.includes('Nationwide') ? 'areas' : 'states'}</span>` : ''}
          </p>
        </div>
        <div class="co-users">
          <div><span class="s-val">${c.employeesEst != null ? '~' + c.employeesEst : 'N/A'}</span><span class="s-label">Est. employees</span></div>
          <div><span class="s-val">${pv != null ? money(pv) : 'N/A'}</span><span class="s-label">Potential / year</span></div>
          <div><span class="s-val">${countOf(c.users)}<span class="s-plus">+${countOf(c.incoming)}</span></span><span class="s-label">Users + incoming</span></div>
        </div>
      </header>

      <div class="co-body" id="${id}" ${isOpen ? '' : 'hidden'}>
        <div class="co-col">
          <dl class="co-facts">
            <div><dt>Specialty</dt><dd>${esc(c.specialty)}
              <span class="co-tags">${c.caseTypes.map((t) => `<span>${esc(t)}</span>`).join('')}</span></dd></div>
            <div><dt>HQ and locations</dt><dd>${esc(c.locations)}</dd></div>
            <div><dt>Employees</dt><dd>${esc(c.employees)}</dd></div>
            <div><dt>Client fee</dt><dd class="${isUnknown(c.fee) ? 'unknown' : ''}">${esc(c.fee)}</dd></div>
            <div><dt>Average pre-litigation timeline</dt><dd class="${isUnknown(c.preLit) ? 'unknown' : ''}">${esc(c.preLit)}</dd></div>
            <div><dt>Notes</dt><dd>${esc(c.notes)}</dd></div>
          </dl>

          ${c.users.length ? `<h3>Current users</h3>
            <ul class="people">${c.users.map(([title, n]) => personHtml(title, n)).join('')}</ul>` : ''}
          <h3>Incoming users</h3>
          ${c.incoming.length ? `<ul class="people">${c.incoming.map((p) => personHtml(p.title, p.count, p.starts)).join('')}</ul>` : '<p class="co-none">None added yet.</p>'}

          ${c.feedback.length ? `<h3>Feedback for us</h3>${c.feedback.map((f) => `
            <blockquote class="feedback">
              <p>“${esc(f.text)}”</p>
              <footer>${esc(f.from)} · ${date(f.date)}</footer>
            </blockquote>`).join('')}` : ''}
        </div>

        <div class="co-col">
          <h3>How they run cases <span class="co-count">${n} of ${WORKFLOW.length} steps described</span></h3>
          ${workflowHtml(c)}
        </div>
      </div>
    </article>`;
}

const shown = () => sorted(COMPANIES.filter(matches));
const allOpen = (list) => list.every((c) => opened.has(c.company));

function listHtml() {
  const list = shown();
  const active = Object.entries(filters).some(([k, v]) => k !== 'sort' && v);
  return `
    <div class="results-line">
      <span>Showing ${list.length} of ${COMPANIES.length} firms</span>
      <span class="results-btns">
        ${active ? '<button class="btn btn-small clear-filters" type="button">Clear filters</button>' : ''}
        ${list.length ? `<button class="btn btn-small" type="button" data-toggle-all>${allOpen(list) ? 'Collapse all' : 'Expand all'}</button>` : ''}
      </span>
    </div>
    ${list.length ? list.map(cardHtml).join('') : '<div class="card empty-view">No firms match these filters.</div>'}
    <p class="note">From the PI law firm profiles sheet (public websites and data vendors). Thompson Law, Bader Law, and The Simon Law Group use Finch already, but their user numbers are sample data, and they are not part of the 12 sample customers or the revenue on Forecasting & Client Management. Employee counts are estimates; where the sheet gives a range we use the middle. Potential is our $${PRICING.perCase.toLocaleString('en-US')} fee on every case the firm takes in a year, which we estimate at ${CASES_PER_EMPLOYEE} cases for each employee. Grey text means the firm doesn’t say.</p>`;
}

export function usersView() {
  return `${userTypesView()}${filterBar()}<div class="co-list" data-toc="Law firms">${listHtml()}</div>`;
}

export function bindUsers(root) {
  bindUserTypes(root);
  const bar = root.querySelector('.filter-bar');
  const list = root.querySelector('.co-list');
  if (!bar) return;
  const update = (e) => {
    const el = e.target.closest('[data-filter]');
    if (!el) return;
    filters[el.dataset.filter] = el.value;
    list.innerHTML = listHtml();
  };
  bar.addEventListener('input', update);
  bar.addEventListener('change', update);
  list.addEventListener('click', (e) => {
    if (e.target.closest('[data-toggle-all]')) {
      const firms = shown();
      const close = allOpen(firms);
      firms.forEach((c) => (close ? opened.delete(c.company) : opened.add(c.company)));
      list.innerHTML = listHtml();
      list.querySelector('[data-toggle-all]').focus({ preventScroll: true });
      return;
    }
    // Clicking anywhere on a firm's header works, apart from its links.
    const head = e.target.closest('.co-head');
    if (head && !e.target.closest('a, .co-link')) {
      const btn = head.querySelector('.co-toggle');
      const name = btn.dataset.toggle;
      const open = !opened.has(name);
      if (open) opened.add(name); else opened.delete(name);
      btn.setAttribute('aria-expanded', String(open));
      head.parentElement.classList.toggle('open', open);
      head.nextElementSibling.hidden = !open;
      list.querySelector('[data-toggle-all]').textContent = allOpen(shown()) ? 'Collapse all' : 'Expand all';
      return;
    }
    if (!e.target.closest('.clear-filters')) return;
    Object.keys(filters).forEach((k) => { if (k !== 'sort') filters[k] = ''; });
    bar.querySelectorAll('[data-filter]').forEach((el) => { if (el.dataset.filter !== 'sort') el.value = ''; });
    list.innerHTML = listHtml();
  });
}
