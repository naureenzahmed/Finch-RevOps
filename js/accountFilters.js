import { AREA_NAMES, OFFERINGS, SIZES, STAGES, REPS, committee, fitOf } from './data.js';
import { STATUSES, statusOf } from './accountStatus.js';
import { activityText, historyShort, matchesSearch, downloadCsv } from './shared.js';

// The row of filters above a list of accounts, on the Accounts page, which keeps
// its own copy of NO_FILTERS with what is picked.
export const NO_FILTERS = { area: '', offering: '', size: '', stage: '', status: '', owner: '', coverage: '', engagement: '', q: '' };
const COVERAGE = { full: 'Full committee', gap: 'Has a gap', nodm: 'No decision maker' };
const ENGAGEMENT = { active: 'Active in 30 days', quiet: 'No recent activity' };

export const isFiltered = (f) => Object.keys(NO_FILTERS).some((k) => f[k].trim());

// mem is what this browser remembers, which includes the statuses picked.
export function matchesFilters(a, f, mem) {
  const c = committee(a);
  return (!f.area || a.area === f.area)
    && (!f.offering || a.offering === f.offering)
    && (!f.size || a.size === f.size)
    && (!f.stage || a.stage === f.stage)
    && (!f.status || statusOf(a, mem) === (f.status === 'none' ? '' : f.status))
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
      ${sel('area', 'All practice areas', pairs(AREA_NAMES))}
      ${sel('offering', 'All offerings', Object.entries(OFFERINGS).map(([k, o]) => [k, o.name]))}
      ${sel('size', 'All sizes', pairs(SIZES))}
      ${sel('stage', 'All stages', pairs(STAGES))}
      ${sel('status', 'All statuses', [...pairs(STATUSES), ['none', 'No status']])}
      ${owners ? sel('owner', 'All owners', pairs(REPS)) : ''}
      ${sel('coverage', 'Any coverage', Object.entries(COVERAGE))}
      ${sel('engagement', 'Any engagement', Object.entries(ENGAGEMENT))}
      <input class="text-input" type="search" data-q placeholder="Name or domain" aria-label="Name or domain" value="${f.q.replace(/"/g, '&quot;')}" />
      <button class="btn" type="button" data-export>Export CSV</button>
    </div>`;
}

// onChange redraws the page. rows are the accounts to export, filename what to call the file.
export function bindFilters(el, f, { onChange, rows, filename, mem }) {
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
    ['Law firm', 'Domain', 'Practice area', 'Best fit', 'Size', 'Stage', 'Status', 'Points', 'Top signal', 'Committee', 'Owner', 'History'],
    rows.map((a) => [a.name, a.domain, a.area, fitOf(a).name, a.size, a.stage, statusOf(a, mem), a.points, activityText(a) || '',
      committee(a).map((r) => `${r.short}:${r.state}`).join(' '), a.owner,
      a.history ? `${historyShort(a.history)}, ${a.history.furthest}` : ''])));
}
