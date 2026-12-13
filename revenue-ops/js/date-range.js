// Period picker: preset buttons (last 30/90/180/360 days, YTD) plus From/To
// boxes that open a two-month calendar. Days after today can't be picked.
//
//   dateRangeHtml(range)                     -> markup
//   bindDateRange(el, { get, set })          -> draws the picker inside el and wires it up;
//                                               set(range) is called on every change.
//                                               Returns a function that redraws it
//
// range = { preset: '30' | '90' | '180' | '360' | 'ytd' | null, from: Date, to: Date }

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const PRESETS = [
  ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['180', 'Last 180 days'], ['360', 'Last 360 days'], ['ytd', 'YTD'],
];
const SHORT = { 30: '30 days', 90: '90 days', 180: '180 days', 360: '360 days', ytd: 'YTD' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const today = () => startOfDay(new Date());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const same = (a, b) => a && b && a.getTime() === b.getTime();
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };

export function presetRange(preset) {
  const t = today();
  const from = preset === 'ytd' ? new Date(t.getFullYear(), 0, 1) : addDays(t, -(Number(preset) - 1));
  return { preset, from, to: t };
}

export function rangeLabel(r) {
  if (r.preset === 'ytd') return `year to date (since ${fmt(r.from, true)})`;
  if (r.preset) return `in the last ${r.preset} days`;
  return `from ${fmt(r.from, true)} to ${fmt(r.to, true)}`;
}

function fmt(d, plain = false) {
  const md = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (!plain && same(d, today())) return `Today, ${md}`;
  return d.getFullYear() === today().getFullYear() ? md : `${md}, ${d.getFullYear()}`;
}

const CAL_ICON = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2"/><path d="M3 8.5h14M7 2.5v4M13 2.5v4"/></svg>';

export function dateRangeHtml(r) {
  return `
    <div class="dr">
      <div class="dr-presets" role="group" aria-label="Period">
        ${PRESETS.map(([p, label]) => `<button type="button" class="dr-preset" data-preset="${p}" aria-pressed="${r.preset === p}" aria-label="${label}">${SHORT[p]}</button>`).join('')}
      </div>
      <div class="dr-fields">
        <div class="dr-boxes${r.preset ? '' : ' custom'}">
          ${['from', 'to'].map((w) => `
            <button type="button" class="dr-field" data-which="${w}" aria-haspopup="dialog" aria-expanded="false">
              <span class="dr-label">${w === 'from' ? 'From' : 'To'}</span>
              <span class="dr-value">${CAL_ICON}<span>${fmt(r[w])}</span></span>
            </button>`).join('')}
          ${r.preset ? '' : '<button type="button" class="dr-clear" aria-label="Clear dates and go back to the last 30 days" title="Clear dates">×</button>'}
        </div>
        <div class="dr-pop" role="dialog" aria-label="Choose a period" hidden></div>
      </div>
    </div>`;
}

export function bindDateRange(el, { get, set }) {
  const pop = () => el.querySelector('.dr-pop');
  const apply = (r) => { set(r); el.innerHTML = dateRangeHtml(get()); };
  el.innerHTML = dateRangeHtml(get());
  // Calendar state while the pop-up is open.
  let picking = 'from';
  let draft = null;     // { from, to }
  let view = null;      // first of the right-hand month
  let hover = null;

  const fields = () => el.querySelectorAll('.dr-field');

  function monthHtml(first) {
    const t = today();
    const lead = first.getDay();
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const end = draft.to || (picking === 'to' && hover && hover >= draft.from ? hover : null);
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="dr-day dr-blank" aria-hidden="true"></span>';
    for (let n = 1; n <= days; n++) {
      const d = new Date(first.getFullYear(), first.getMonth(), n);
      const future = d > t;
      const isFrom = same(d, draft.from);
      const isTo = same(d, end);
      const inRange = draft.from && end && d > draft.from && d < end;
      const cls = ['dr-day', isFrom || isTo ? 'sel' : '', isFrom && end ? 'start' : '', isTo && !isFrom ? 'end' : '', inRange ? 'in' : '', same(d, t) ? 'today' : ''].filter(Boolean).join(' ');
      cells += `<button type="button" class="${cls}" data-day="${key(d)}" ${future ? 'disabled' : ''} aria-pressed="${isFrom || isTo}" aria-label="${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${same(d, t) ? ', today' : ''}">${n}</button>`;
    }
    return `
      <div class="dr-month">
        <h4>${MONTHS[first.getMonth()]} ${first.getFullYear()}</h4>
        <div class="dr-grid">
          ${DOW.map((w) => `<span class="dr-dow" aria-hidden="true">${w}</span>`).join('')}
          ${cells}
        </div>
      </div>`;
  }

  function renderPop() {
    const left = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    const t = today();
    const atEnd = view.getFullYear() === t.getFullYear() && view.getMonth() === t.getMonth();
    pop().innerHTML = `
      <div class="dr-nav">
        <button type="button" class="dr-arrow" data-nav="-1" aria-label="Previous month">‹</button>
        <button type="button" class="dr-arrow" data-nav="1" aria-label="Next month" ${atEnd ? 'disabled' : ''}>›</button>
      </div>
      <div class="dr-months">${monthHtml(left)}${monthHtml(view)}</div>
      <div class="dr-foot">
        <span class="dr-hint">${picking === 'from' ? 'Pick the start date' : `Start ${fmt(draft.from, true)} · now pick the end date`}</span>
        <button type="button" class="btn btn-small" data-cancel>Cancel</button>
      </div>`;
    fields().forEach((f) => {
      f.classList.toggle('active', f.dataset.which === picking);
      f.setAttribute('aria-expanded', 'true');
    });
  }

  function open(which) {
    const r = get();
    picking = which;
    draft = { from: r.from, to: which === 'from' ? r.to : null };
    if (which === 'from') draft.to = null;
    const anchor = which === 'to' ? r.to : r.from;
    view = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    // Keep the right-hand month from going past this month.
    const t = today();
    if (view.getFullYear() === t.getFullYear() && view.getMonth() === t.getMonth()) { /* fine */ }
    // Two months side by side: put the start date's month on the left.
    // Phones show one month, so keep the start date's month in view.
    else if (which === 'from' && !matchMedia('(max-width: 720px)').matches) view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    if (view > t) view = new Date(t.getFullYear(), t.getMonth(), 1);
    pop().hidden = false;
    renderPop();
    pop().querySelector('.dr-day.sel, .dr-day.today, .dr-day:not([disabled]):not(.dr-blank)')?.focus({ preventScroll: true });
  }

  function close(refocus = true) {
    if (pop().hidden) return;
    const which = picking;
    pop().hidden = true;
    pop().innerHTML = '';
    hover = null;
    fields().forEach((f) => { f.classList.remove('active'); f.setAttribute('aria-expanded', 'false'); });
    if (refocus) el.querySelector(`.dr-field[data-which="${which}"]`)?.focus({ preventScroll: true });
  }

  el.addEventListener('click', (e) => {
    const preset = e.target.closest('[data-preset]');
    if (preset) { close(false); apply(presetRange(preset.dataset.preset)); return; }
    if (e.target.closest('.dr-clear')) { close(false); apply(presetRange('30')); return; }
    const field = e.target.closest('.dr-field');
    if (field) {
      if (!pop().hidden && picking === field.dataset.which) close();
      else open(field.dataset.which);
      return;
    }
    if (e.target.closest('[data-cancel]')) { close(); return; }
    const nav = e.target.closest('[data-nav]');
    if (nav) { view = new Date(view.getFullYear(), view.getMonth() + Number(nav.dataset.nav), 1); renderPop(); return; }
    const day = e.target.closest('[data-day]');
    if (day && !day.disabled) {
      const d = fromKey(day.dataset.day);
      if (picking === 'from' || d < draft.from) {
        draft = { from: d, to: null };
        picking = 'to';
        renderPop();
        pop().querySelector(`[data-day="${key(d)}"]`)?.focus({ preventScroll: true });
      } else {
        close(false);
        apply({ preset: null, from: draft.from, to: d });
        el.querySelector('.dr-field[data-which="to"]')?.focus({ preventScroll: true });
      }
    }
  });

  // Preview the range while choosing the end date.
  el.addEventListener('mouseover', (e) => {
    if (pop().hidden || picking !== 'to') return;
    const day = e.target.closest('[data-day]:not([disabled])');
    const d = day ? fromKey(day.dataset.day) : null;
    if (same(d, hover)) return;
    hover = d;
    pop().querySelectorAll('[data-day]').forEach((b) => {
      const bd = fromKey(b.dataset.day);
      const end = hover && hover >= draft.from ? hover : null;
      b.classList.toggle('in', !!end && bd > draft.from && bd < end);
      b.classList.toggle('sel', same(bd, draft.from) || same(bd, end));
      b.classList.toggle('end', !!end && same(bd, end) && !same(bd, draft.from));
      b.classList.toggle('start', !!end && same(bd, draft.from));
    });
  });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop().hidden) { e.stopPropagation(); close(); return; }
    // Arrow keys move between days in the calendar.
    const day = e.target.closest?.('[data-day]');
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!day || !step) return;
    e.preventDefault();
    const next = addDays(fromKey(day.dataset.day), step);
    if (next > today()) return;
    const left = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    if (next < left) view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    if (next >= new Date(view.getFullYear(), view.getMonth() + 1, 1)) view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    renderPop();
    pop().querySelector(`[data-day="${key(next)}"]`)?.focus();
  });

  // Click outside closes it. Removes itself once the page is gone.
  const outside = (e) => {
    if (!el.isConnected) { document.removeEventListener('mousedown', outside); return; }
    if (!pop().hidden && !el.querySelector('.dr-fields').contains(e.target)) close(false);
  };
  document.addEventListener('mousedown', outside);

  return () => { el.innerHTML = dateRangeHtml(get()); }; // redraws it after the period is changed elsewhere
}
