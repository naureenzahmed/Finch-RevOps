// Incoming users page: one card per company with its people, cases and
// feedback, and a filter bar at the top.
import { COMPANIES, DEAL_SIZES, EMPLOYEE_BANDS, STATE_NAMES } from './users-data.js';
import { companyLink } from '../../js/companyPanel.js';

const filters = { q: '', industry: '', state: '', deal: '', employees: '' };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(v % 1e6 ? 2 : 0).replace(/\.?0+$/, '') + 'M' : Math.round(v / 1000) + 'k');
const date = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const months = (days) => `${days} days (~${Math.round(days / 30)} months)`;
const uniq = (key) => [...new Set(COMPANIES.map((c) => c[key]))].sort();

function matches(c) {
  const deal = DEAL_SIZES.find((d) => d.id === filters.deal);
  const emp = EMPLOYEE_BANDS.find((d) => d.id === filters.employees);
  return (!filters.q || c.company.toLowerCase().includes(filters.q.toLowerCase()))
    && (!filters.industry || c.industry === filters.industry)
    && (!filters.state || c.state === filters.state)
    && (!deal || deal.test(c.dealSize))
    && (!emp || emp.test(c.employees));
}

const select = (id, label, options) => `
  <label class="f-field">
    <span>${label}</span>
    <select data-filter="${id}">
      <option value="">All</option>
      ${options.map(([v, t]) => `<option value="${esc(v)}" ${filters[id] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}
    </select>
  </label>`;

function filterBar() {
  return `
    <section class="card filter-bar" aria-label="Filter companies">
      <label class="f-field f-search">
        <span>Company name</span>
        <input type="search" data-filter="q" value="${esc(filters.q)}" placeholder="Search companies" autocomplete="off" />
      </label>
      ${select('industry', 'Industry', uniq('industry').map((v) => [v, v]))}
      ${select('state', 'State', uniq('state').map((v) => [v, STATE_NAMES[v] || v]))}
      ${select('deal', 'Deal size', DEAL_SIZES.map((d) => [d.id, d.label]))}
      ${select('employees', 'Employees', EMPLOYEE_BANDS.map((d) => [d.id, d.label]))}
    </section>`;
}

function timelineHtml(cs) {
  return `
    <ol class="timeline">
      ${cs.timeline.map(([step, when], i) => `
        <li class="${i < cs.stage ? 'done' : i === cs.stage ? 'now' : ''}">
          <span class="t-dot" aria-hidden="true"></span>
          <span class="t-step">${esc(step)}${i === cs.stage ? '<span class="sr"> (current step)</span>' : ''}</span>
          <span class="t-date">${shortDate(when)}</span>
        </li>`).join('')}
    </ol>`;
}

function cardHtml(c) {
  return `
    <article class="card co-card">
      <header class="co-head">
        <div>
          <h2>${companyLink(c.company)}</h2>
          <p class="co-meta">
            <span>${esc(c.industry)}</span>
            <span>${esc(STATE_NAMES[c.state] || c.state)}</span>
            <span>${c.employees.toLocaleString('en-US')} employees</span>
            <span>Deal ${money(c.dealSize)}</span>
          </p>
        </div>
        <div class="co-users">
          <div><span class="s-val">${c.currentUsers}</span><span class="s-label">Current users</span></div>
          <div><span class="s-val">+${c.incoming.length}</span><span class="s-label">Incoming</span></div>
        </div>
      </header>

      <p class="co-summary">${esc(c.summary)}</p>

      <div class="co-body">
        <div class="co-col">
          <dl class="co-facts">
            <div><dt>Specialty</dt><dd>${esc(c.specialty)}</dd></div>
            <div><dt>Terms of service</dt><dd>${esc(c.terms)}</dd></div>
            <div><dt>Average pre-litigation timeline</dt><dd>${months(c.preLitDays)}</dd></div>
          </dl>

          <h3>Incoming users</h3>
          <ul class="people">
            ${c.incoming.map((p) => `
              <li>
                <span class="avatar" aria-hidden="true">${esc(p.name.split(' ').map((w) => w[0]).join(''))}</span>
                <span class="p-main"><b>${esc(p.name)}</b><span>${esc(p.role)}</span></span>
                <span class="p-date">Starts ${date(p.start)}</span>
              </li>`).join('')}
          </ul>

          <h3>Feedback for us</h3>
          ${c.feedback.map((f) => `
            <blockquote class="feedback">
              <p>“${esc(f.text)}”</p>
              <footer>${esc(f.from)} · ${date(f.date)}</footer>
            </blockquote>`).join('')}
        </div>

        <div class="co-col">
          <h3>Possible cases</h3>
          ${c.cases.map((cs) => `
            <section class="case">
              <div class="case-head">
                <h4>${esc(cs.type)}</h4>
                <span class="case-size">${money(cs.size)}</span>
              </div>
              <p>${esc(cs.desc)}</p>
              ${timelineHtml(cs)}
            </section>`).join('')}
        </div>
      </div>
    </article>`;
}

function listHtml() {
  const list = COMPANIES.filter(matches);
  const active = Object.values(filters).some(Boolean);
  return `
    <div class="results-line">
      <span>Showing ${list.length} of ${COMPANIES.length} companies</span>
      ${active ? '<button class="btn btn-small clear-filters" type="button">Clear filters</button>' : ''}
    </div>
    ${list.length ? list.map(cardHtml).join('') : '<div class="card empty-view">No companies match these filters.</div>'}
    <p class="note">Sample data.</p>`;
}

export function usersView() {
  return `${filterBar()}<div class="co-list">${listHtml()}</div>`;
}

export function bindUsers(root) {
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
    if (!e.target.closest('.clear-filters')) return;
    Object.keys(filters).forEach((k) => { filters[k] = ''; });
    bar.querySelectorAll('[data-filter]').forEach((el) => { el.value = ''; });
    list.innerHTML = listHtml();
  });
}
