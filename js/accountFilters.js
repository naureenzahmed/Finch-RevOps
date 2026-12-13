import { INDUSTRY_NAMES, SIZES, STAGES, REPS, committee } from './data.js';
import { activityText, historyShort, matchesSearch, downloadCsv } from './shared.js';

// The row of filters above a list of accounts, shared by All Accounts and My Accounts.
// Each page keeps its own copy of NO_FILTERS with what is picked.
export const NO_FILTERS = { industry: '', size: '', stage: '', owner: '', coverage: '', engagement: '', q: '' };
const COVERAGE = { full: 'Full committee', gap: 'Has a gap', nodm: 'No decision maker' };
const ENGAGEMENT = { active: 'Active in 30 days', quiet: 'No recent activity' };

export const isFiltered = (f) => Object.keys(NO_FILTERS).some((k) => f[k].trim());

export function matchesFilters(a, f) {
  const c = committee(a);
  return (!f.industry || a.industry === f.industry)
    && (!f.size || a.size === f.size)
    && (!f.stage || a.stage === f.stage)
    && (!f.owner || a.owner === f.owner)
    && (!f.coverage
      || (f.coverage === 'full' && c.every((r) => r.state !== 'gap'))
      || (f.coverage === 'gap' && c.some((r) => r.state === 'gap'))
      || (f.coverage === 'nodm' && c[0].state === 'gap'))
    && (!f.engagement || (f.engagement === 'active') === !!a.activity)
    && matchesSearch(a, f.q.trim().toLowerCase());
}

// owners is off where every account has the same owner.
export function filterBar(f, { owners = true } = {}) {
  const sel = (key, all, options) => `
    <select class="select small-sq" data-f="${key}" aria-label="${all}">
      <option value="">${all}</option>
      ${options.map(([v, l]) => `<option value="${v}" ${f[key] === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select>`;
  const pairs = (arr) => arr.map((v) => [v, v]);
  return `
    <div class="filters" style="margin-top:22px">
      ${sel('industry', 'All industries', pairs(INDUSTRY_NAMES))}
      ${sel('size', 'All sizes', pairs(SIZES))}
      ${sel('stage', 'All stages', pairs(STAGES))}
      ${owners ? sel('owner', 'All owners', pairs(REPS)) : ''}
      ${sel('coverage', 'Any coverage', Object.entries(COVERAGE))}
      ${sel('engagement', 'Any engagement', Object.entries(ENGAGEMENT))}
      <input class="text-input" type="search" data-q placeholder="Name or domain" aria-label="Name or domain" value="${f.q.replace(/"/g, '&quot;')}" />
      <button class="btn" type="button" data-export>Export CSV</button>
    </div>`;
}

// onChange redraws the page. rows are the accounts to export, filename what to call the file.
export function bindFilters(el, f, { onChange, rows, filename }) {
  el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => {
    f[s.dataset.f] = s.value;
    onChange();
    el.querySelector(`[data-f="${s.dataset.f}"]`).focus();
  }));
  const q = el.querySelector('[data-q]');
  q.addEventListener('input', () => {
    f.q = q.value;
    onChange();
    const again = el.querySelector('[data-q]');
    again.focus();
    again.setSelectionRange(again.value.length, again.value.length);
  });
  el.querySelector('[data-export]').addEventListener('click', () => downloadCsv(filename,
    ['Company', 'Domain', 'Industry', 'Size', 'Stage', 'Points', 'Top signal', 'Committee', 'Owner', 'History'],
    rows.map((a) => [a.name, a.domain, a.industry, a.size, a.stage, a.points, activityText(a) || '',
      committee(a).map((r) => `${r.short}:${r.state}`).join(' '), a.owner,
      a.history ? `${historyShort(a.history)}, ${a.history.furthest}` : ''])));
}
