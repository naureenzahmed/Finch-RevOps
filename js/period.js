// Time period buttons, plus a start and an end date that each open a small calendar.
// What you pick is remembered in this browser. Days are ISO dates, like 2026-12-08.
const DAY = 86400000;
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);
export const dayNumber = (day) => utc(day).getTime() / DAY;
const addDays = (day, n) => iso(new Date(utc(day).getTime() + n * DAY));
const nice = (day) => utc(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const full = (day) => utc(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const NAMES = { from: 'Start date', to: 'End date' };

// today is the last day that can be picked and first the earliest; start is the period shown to begin with.
// yearBefore adds buttons for the year before last and for every year since.
export function createPeriod({ storeKey, today, first, start, yearBefore = false }) {
  const year = Number(today.slice(0, 4));
  const sixMonths = () => {
    const d = utc(today);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 6);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(Number(today.slice(8)), last));
    return addDays(iso(d), 1);
  };
  const PRESETS = {
    d15: { label: 'Last 15 days', range: [addDays(today, -14), today] },
    d30: { label: 'Last 30 days', range: [addDays(today, -29), today] },
    d60: { label: 'Last 60 days', range: [addDays(today, -59), today] },
    d90: { label: 'Last 90 days', range: [addDays(today, -89), today] },
    m6: { label: 'Last 6 months', range: [sixMonths(), today] },
    ytd: { label: 'Last year to date', range: [`${year}-01-01`, today] },
    year: { label: 'Last year', range: [`${year - 1}-01-01`, `${year - 1}-12-31`] },
    ...(yearBefore && { before: { label: String(year - 2), range: [`${year - 2}-01-01`, `${year - 2}-12-31`] }, all: { label: 'All years', range: [`${year - 2}-01-01`, today] } }),
  };
  const allowed = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && d >= first && d <= today;

  let state = { preset: start };
  try {
    const s = JSON.parse(localStorage.getItem(storeKey) || 'null');
    if (PRESETS[s?.preset]) state = { preset: s.preset };
    else if (allowed(s?.from) && allowed(s?.to) && s.from <= s.to) state = { from: s.from, to: s.to };
  } catch { /* start with the usual period */ }

  const range = () => (state.preset ? PRESETS[state.preset].range : [state.from, state.to]);

  function calendarHtml(which, month) {
    const [y, m] = month.split('-').map(Number);
    const [from, to] = range();
    const chosen = which === 'from' ? from : to;
    const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const years = [];
    for (let n = Number(first.slice(0, 4)); n <= year; n++) years.push(n);
    const outside = (n) => `${y}-${String(n).padStart(2, '0')}`;
    return `
      <div class="pd-cal-head">
        <button type="button" data-step="-1" aria-label="Previous month" ${month <= first.slice(0, 7) ? 'disabled' : ''}>‹</button>
        <select data-month aria-label="Month">${MONTHS.map((name, i) => `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''} ${outside(i + 1) > today.slice(0, 7) || outside(i + 1) < first.slice(0, 7) ? 'disabled' : ''}>${name.slice(0, 3)}</option>`).join('')}</select>
        <select data-year aria-label="Year">${years.map((n) => `<option ${n === y ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <button type="button" data-step="1" aria-label="Next month" ${month >= today.slice(0, 7) ? 'disabled' : ''}>›</button>
      </div>
      <div class="pd-days">
        ${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => `<span aria-hidden="true">${d}</span>`).join('')}
        ${'<i></i>'.repeat(blanks)}
        ${Array.from({ length: days }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, '0')}`;
          const look = [day === from || day === to ? 'end' : day > from && day < to ? 'in' : '', day === today ? 'today' : ''].join(' ').trim();
          return `<button type="button" data-day="${day}" class="${look}" aria-label="${full(day)}" aria-pressed="${day === chosen}" ${allowed(day) ? '' : 'disabled'}>${i + 1}</button>`;
        }).join('')}
      </div>`;
  }

  function view() {
    return `
      <div class="pd" role="group" aria-label="Time period">
        <div class="pd-presets">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="btn btn-small" data-preset="${k}">${p.label}</button>`).join('')}</div>
        <div class="pd-dates">${Object.entries(NAMES).map(([k, name]) => `
          <button type="button" class="btn btn-small pd-date" data-open="${k}" aria-haspopup="dialog" aria-expanded="false"><span>${name}</span> <b></b></button>`).join('')}
          <div class="pd-cal" role="dialog" hidden></div>
        </div>
      </div>`;
  }

  // changed is called after every new period.
  function bind(root, changed) {
    const box = root.querySelector('.pd');
    const cal = box.querySelector('.pd-cal');
    const opener = (which) => box.querySelector(`[data-open="${which}"]`);
    let open = null;
    let month = '';

    const draw = () => {
      box.querySelectorAll('[data-preset]').forEach((b) => {
        b.classList.toggle('dark', b.dataset.preset === state.preset);
        b.setAttribute('aria-pressed', String(b.dataset.preset === state.preset));
      });
      range().forEach((day, i) => { opener(['from', 'to'][i]).querySelector('b').textContent = nice(day); });
    };
    const drawCalendar = (focus) => {
      cal.innerHTML = calendarHtml(open, month);
      if (focus) cal.querySelector(focus)?.focus();
    };
    const outsideClick = (e) => {
      if (!box.isConnected) document.removeEventListener('pointerdown', outsideClick);
      else if (!e.target.closest('.pd-dates')) close();
    };
    const close = () => {
      if (!open) return;
      opener(open).setAttribute('aria-expanded', 'false');
      open = null;
      cal.hidden = true;
      document.removeEventListener('pointerdown', outsideClick);
    };
    const show = (which) => {
      close();
      open = which;
      const day = range()[which === 'from' ? 0 : 1];
      month = day.slice(0, 7);
      cal.hidden = false;
      cal.dataset.for = which;
      cal.setAttribute('aria-label', NAMES[which]);
      opener(which).setAttribute('aria-expanded', 'true');
      drawCalendar(`[data-day="${day}"]`);
      document.addEventListener('pointerdown', outsideClick);
    };
    const goTo = (y, m, focus) => {
      const d = iso(new Date(Date.UTC(y, m - 1, 1))).slice(0, 7);
      month = d < first.slice(0, 7) ? first.slice(0, 7) : d > today.slice(0, 7) ? today.slice(0, 7) : d;
      drawCalendar(focus);
    };
    const set = (next) => {
      state = next;
      try { localStorage.setItem(storeKey, JSON.stringify(state)); } catch { /* storage off: lasts this visit only */ }
      draw();
      changed();
    };

    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.preset) { close(); set({ preset: b.dataset.preset }); }
      else if (b.dataset.open) { if (open === b.dataset.open) close(); else show(b.dataset.open); }
      else if (b.dataset.step) {
        const [y, m] = month.split('-').map(Number);
        goTo(y, m + Number(b.dataset.step), `[data-step="${b.dataset.step}"]`);
      } else if (b.dataset.day) {
        const day = b.dataset.day;
        const which = open;
        let [from, to] = range();
        // A start after the end, or an end before the start, moves the other date along with it.
        if (which === 'from') { from = day; if (to < day) to = day; } else { to = day; if (from > day) from = day; }
        close();
        opener(which).focus();
        set({ from, to });
      }
    });
    cal.addEventListener('change', (e) => {
      const isYear = e.target.matches('[data-year]');
      goTo(Number(cal.querySelector('[data-year]').value), Number(cal.querySelector('[data-month]').value), isYear ? '[data-year]' : '[data-month]');
    });
    box.addEventListener('keydown', (e) => {
      if (!open) return;
      if (e.key === 'Escape') { const which = open; close(); opener(which).focus(); return; }
      const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!by || !e.target.dataset.day) return;
      e.preventDefault();
      const day = addDays(e.target.dataset.day, by);
      if (!allowed(day)) return;
      month = day.slice(0, 7);
      drawCalendar(`[data-day="${day}"]`);
    });
    draw();
  }

  return { view, bind, range };
}

// A period split into bars for a chart: days for about two weeks, weeks for up to four months, then months.
// maxDays is the longest period shown by day. wholeWeeks counts weeks back from the last day, so the last one is never cut short.
export function bars([from, to], { maxDays = 16, wholeWeeks = false } = {}) {
  const first = dayNumber(from);
  const last = dayNumber(to);
  const per = last - first < maxDays ? 'Day' : last - first < 120 ? 'Week' : 'Month';
  const out = [];
  for (let n = first; n <= last; n++) {
    const d = new Date(n * 86400000);
    const day = d.toISOString().slice(0, 10);
    if (!out.length || per === 'Day' || (per === 'Week' && (wholeWeeks ? (last - n) % 7 === 6 : !d.getUTCDay())) || (per === 'Month' && d.getUTCDate() === 1)) {
      const withYear = !out.length || !d.getUTCMonth();
      out.push({ range: [day, day], label: d.toLocaleDateString('en-GB', per === 'Month' ? { month: 'short', year: withYear ? 'numeric' : undefined, timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }) });
    } else out[out.length - 1].range[1] = day;
  }
  return { per, list: out };
}
