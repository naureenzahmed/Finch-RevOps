// Activity mapping page: a dashboard of industries, one box each, with an
// "Add an industry" button. Industries added here are kept in this browser.

import { caseTypesView } from './case-types.js';

// SAMPLE DATA (made up) — replace with real figures.
const BASE_INDUSTRIES = [
  { name: 'Technology', accounts: 42, activities: 318, pipeline: 2400000 },
  { name: 'Healthcare', accounts: 27, activities: 196, pipeline: 1650000 },
  { name: 'Pharmaceuticals', accounts: 15, activities: 121, pipeline: 1280000 },
  { name: 'Financial services', accounts: 33, activities: 254, pipeline: 2100000 },
  { name: 'Manufacturing', accounts: 21, activities: 142, pipeline: 940000 },
  { name: 'Retail & e-commerce', accounts: 24, activities: 167, pipeline: 780000 },
  { name: 'Energy & utilities', accounts: 12, activities: 88, pipeline: 1120000 },
  { name: 'Education', accounts: 18, activities: 103, pipeline: 460000 },
];

const STORE_KEY = 'revops.addedIndustries';

function loadAdded() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(list) ? list.filter((n) => typeof n === 'string') : [];
  } catch { return []; }
}
function saveAdded(list) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch { /* storage off: keep for this visit only */ }
}

let added = loadAdded();

const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1000) + 'k');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function industries() {
  return [
    ...BASE_INDUSTRIES,
    ...added.map((name) => ({ name, accounts: 0, activities: 0, pipeline: 0, custom: true })),
  ];
}

function boxHtml(ind, maxActivities) {
  const share = maxActivities ? Math.round((ind.activities / maxActivities) * 100) : 0;
  return `
    <article class="ind-box">
      <div class="ind-top">
        <h3>${esc(ind.name)}</h3>
        ${ind.custom ? `<button class="ind-remove" type="button" data-name="${esc(ind.name)}" aria-label="Remove ${esc(ind.name)}" title="Remove">×</button>` : ''}
      </div>
      <dl class="ind-stats">
        <div><dt>Accounts</dt><dd>${ind.accounts}</dd></div>
        <div><dt>Activities</dt><dd>${ind.activities}</dd></div>
        <div><dt>Open pipeline</dt><dd>${ind.pipeline ? money(ind.pipeline) : '$0'}</dd></div>
      </dl>
      <div class="ind-meter" title="Activity relative to the busiest industry">
        <span style="width:${share}%"></span>
      </div>
      <p class="ind-foot">${ind.custom ? 'No activity yet' : `${share}% of busiest industry`}</p>
    </article>`;
}

function gridHtml() {
  const list = industries();
  const max = Math.max(...list.map((s) => s.activities));
  return list.map((s) => boxHtml(s, max)).join('');
}

// Header action for the page title row (the title itself comes from app.js).
export const ADD_INDUSTRY_BUTTON = `
      <button class="btn btn-primary add-ind" type="button">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>
        Add an industry
      </button>`;

export function activityView() {
  return `
    <section class="card ind-card">
      <div class="card-head">
        <div>
          <h2>Industries</h2>
          <p class="sub">Accounts, activities in the last 30 days and open pipeline by industry</p>
        </div>
      </div>
      <div class="ind-grid">${gridHtml()}</div>
      <p class="note">Sample data.</p>
    </section>

    ${caseTypesView()}

    <dialog class="ind-dialog">
      <form method="dialog" class="ind-form">
        <h2>Add an industry</h2>
        <label for="ind-name">Industry name</label>
        <input id="ind-name" name="name" type="text" maxlength="40" autocomplete="off" placeholder="e.g. Logistics" required />
        <p class="form-error" hidden></p>
        <div class="form-actions">
          <button class="btn" type="button" value="cancel">Cancel</button>
          <button class="btn btn-primary" type="submit" value="add">Add industry</button>
        </div>
      </form>
    </dialog>`;
}

export function bindActivity(root) {
  const grid = root.querySelector('.ind-grid');
  if (!grid) return;
  const dialog = root.querySelector('.ind-dialog');
  const form = dialog.querySelector('form');
  const input = dialog.querySelector('#ind-name');
  const error = dialog.querySelector('.form-error');
  const redraw = () => { grid.innerHTML = gridHtml(); };

  root.querySelector('.add-ind').addEventListener('click', () => {
    form.reset();
    error.hidden = true;
    dialog.showModal();
    input.focus();
  });
  dialog.querySelector('button[value="cancel"]').addEventListener('click', () => dialog.close());

  form.addEventListener('submit', (e) => {
    const name = input.value.trim().replace(/\s+/g, ' ');
    const taken = industries().some((i) => i.name.toLowerCase() === name.toLowerCase());
    if (!name || taken) {
      e.preventDefault();
      error.textContent = name ? `${name} is already on the dashboard.` : 'Enter an industry name.';
      error.hidden = false;
      input.focus();
      return;
    }
    added = [...added, name];
    saveAdded(added);
    redraw();
  });

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('.ind-remove');
    if (!btn) return;
    added = added.filter((n) => n !== btn.dataset.name);
    saveAdded(added);
    redraw();
  });
}
