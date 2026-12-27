import { TODAY, fmtDate, isoDate } from './data.js';
import { dayNumber } from './period.js';
import { emailsStarted } from './history.js';
import { rng } from './rng.js';
import { TEAM } from './team.js';
import { load, save } from './store.js';
import { openRun, localIso, fromIso } from './queueDialogs.js';
import { goToMyAccounts } from './accounts.js';
import { titleCase } from './titleCase.js';

// Sequencing: who is sending this week, how that has moved, and each rep's weekly run.
// Every figure is generated sample data until HubSpot and HeyReach are connected.

const UNASSIGNED = { name: 'Unassigned', email: 0.4, linkedin: 0, unassigned: true };
const EVERYONE = [...TEAM, UNASSIGNED];

// One colour per rep, in the order of js/team.js. The order matters: neighbours in a bar stay easy to
// tell apart, including for colour-blind readers. Add a colour here when someone joins the team.
const COLORS = [
  '#257de0', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647',
  '#581378', '#53360a', '#be08a5', '#6eb2fe', '#216970', '#000db8', '#a32745', '#0091a8',
];
const NO_OWNER = '#c9cdd0';
const colorOf = (r) => (r.unassigned ? NO_OWNER : COLORS[TEAM.indexOf(r) % COLORS.length]);
const SERIES = EVERYONE.map((r) => ({ name: r.name, color: colorOf(r), reps: [r] }));

const METRICS = {
  email: 'Email sequences started',
  sent: 'LinkedIn requests sent',
  accepted: 'LinkedIn requests accepted',
  replies: 'LinkedIn replies',
  would: 'Weekly run: would send',
  pulled: 'Weekly run: pulled by the rep',
};
// The most each rep's run sends in a working day, and the working days in a week.
const EMAIL_CAP = 15;
const LINKEDIN_CAP = 15;
const WORKDAYS = 5;
const listSize = (r) => EMAIL_CAP + (r.noLinkedin ? 0 : LINKEDIN_CAP);

/* ---------- Sample activity, one record per rep per working day ---------- */
const day = (y, m, d) => new Date(y, m, d, 12);
const addDays = (d, n) => day(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
const START = day(TODAY.getFullYear() - 1, 0, 1);
const RUN_LIVE = addDays(TODAY, -22);

const ACTIVITY = new Map(EVERYONE.map((rep) => {
  const r = rng(`sequencing-${rep.name}`);
  const days = [];
  let busy = [1, 1];
  for (let d = START; d <= TODAY; d = addDays(d, 1)) {
    // Each week a rep is somewhere between idle and flat out, on each channel separately.
    if (d.getDay() === 1) busy = [0, 1].map(() => (r() < 0.25 ? 0 : 0.4 + r() * 1.2));
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const email = Math.round(rep.email * busy[0] * r());
    const sent = Math.round(rep.linkedin * busy[1] * (0.5 + r()));
    const accepted = Math.round(sent * (0.12 + r() * 0.22));
    const replies = Math.round(accepted * r() * 0.5);
    const would = rep.on && d >= RUN_LIVE ? listSize(rep) : 0;
    const pulled = would ? Math.floor(r() * 6) : 0;
    days.push({ d, email, sent, accepted, replies, would, pulled });
  }
  return [rep, days];
}));

// Total of one measure for some reps, from one day up to but not including another. A GTM lead's email
// sequences are the ones on Performance, so both pages always show the same.
function total(reps, metric, from, to) {
  const [first, end] = [from, to].map((d) => dayNumber(isoDate(d)));
  return reps.reduce((n, rep) => {
    const started = metric === 'email' && emailsStarted().get(rep.name);
    return n + (started ? started.filter((d) => d >= first && d < end).length
      : ACTIVITY.get(rep).reduce((m, x) => (x.d >= from && x.d < to ? m + x[metric] : m), 0));
  }, 0);
}

/* ---------- Weeks, months and quarters ---------- */
const short = (d) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
const UNITS = {
  week: {
    label: 'Week',
    periods: () => Array.from({ length: 12 }, (_, i) => addDays(monday(TODAY), (i - 11) * 7))
      .map((from) => ({ from, to: addDays(from, 7), label: short(from), full: `Week of ${short(from)}` })),
  },
  month: {
    label: 'Month',
    periods: () => Array.from({ length: 12 }, (_, i) => day(TODAY.getFullYear(), TODAY.getMonth() - 11 + i, 1))
      .map((from) => ({ from, to: day(from.getFullYear(), from.getMonth() + 1, 1), label: from.toLocaleDateString('en-US', { month: 'short' }), full: from.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) })),
  },
  quarter: {
    label: 'Quarter',
    periods: () => [3, 2, 1, 0].map((ago) => day(TODAY.getFullYear(), (Math.floor(TODAY.getMonth() / 3) - ago) * 3, 1)).map((from) => {
      const name = `Q${from.getMonth() / 3 + 1}`;
      return { from, to: day(from.getFullYear(), from.getMonth() + 3, 1), label: name, full: `${name} ${from.getFullYear()}` };
    }),
  },
};

// focus is the rep whose parts of the charts glow; hidden are the reps taken off the charts.
const ui = { unit: 'week', metric: 'email', focus: null, hidden: new Set() };
const num = (n) => n.toLocaleString('en-US');
const asOf = TODAY.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function renderSequencing(el, { toast }) {
  el.innerHTML = `
    <div class="sq-top">
      <p class="lede">Who’s sending sequences this week, and what each rep’s weekly run will send next</p>
      <p class="sq-sample"><span class="chip dashed">Sample data</span> These numbers are made up and are not anyone’s real activity.</p>
    </div>
    <h3 class="h2 sq-h" data-toc="This Week">This Week</h3>
    <div class="sq-two">${emailCard()}${linkedinCard()}</div>
    <div data-over-time></div>
    <div class="sq-head"><h3 class="h2" data-toc="Weekly Run">Weekly Run</h3></div>
    <div class="sq-runs"></div>`;
  drawOverTime(el.querySelector('[data-over-time]'));
  const runs = el.querySelector('.sq-runs');
  const drawRuns = () => { const mem = load(); runs.innerHTML = TEAM.map((r, i) => runRow(r, i, isOn(r, mem))).join(''); };
  runs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-run]');
    if (b) openRepRun(TEAM[b.dataset.run], { toast, drawRuns });
  });
  drawRuns();
}

/* ---------- This week ---------- */
const tomorrow = addDays(TODAY, 1);
const thisWeek = monday(TODAY);
const lastWeek = addDays(thisWeek, -7);
const email7 = (reps) => total(reps, 'email', addDays(tomorrow, -7), tomorrow);
const linkedinLast = (reps, metric = 'sent') => total(reps, metric, lastWeek, thisWeek);

function repBars(values) {
  const max = Math.max(1, ...values.map((v) => v.n));
  return `<ul class="sq-bars">${[...values].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((v) => `
    <li class="${v.n ? '' : 'none'}"><span>${v.name}</span><i><b style="width:${(v.n / max) * 100}%"></b></i><em>${v.n ? num(v.n) : 'None'}</em></li>`).join('')}</ul>`;
}

function emailCard() {
  const n = email7(TEAM);
  const usual = Math.round(total(TEAM, 'email', addDays(tomorrow, -35), addDays(tomorrow, -7)) / 4);
  const diff = n - usual;
  const compare = diff === 0
    ? `The same as an average week in the four before (${usual})`
    : `<b class="${diff > 0 ? 'up' : 'down'}">${num(Math.abs(diff))} ${diff > 0 ? 'more' : 'fewer'}</b> than an average week in the four before (${usual})`;
  // Sample assumption: a sequence runs for six weeks.
  const running = total(TEAM, 'email', addDays(tomorrow, -42), tomorrow);
  return `
    <section class="sq-card">
      <h4>Email <span>HubSpot sequences</span></h4>
      <p class="sq-big"><b>${num(n)}</b> sequences started in the last 7 days</p>
      <p class="sq-line">${compare} <span>· ${num(running)} contacts in a sequence now</span></p>
      ${repBars(TEAM.map((r) => ({ name: r.name, n: email7([r]) })))}
      <p class="sq-foot">Contacts each rep owns, whoever started the sequence. As of ${asOf}.</p>
    </section>`;
}

function linkedinCard() {
  const sent = linkedinLast(TEAM);
  const pct = sent ? Math.round((linkedinLast(TEAM, 'accepted') / sent) * 100) : 0;
  return `
    <section class="sq-card">
      <h4>LinkedIn <span>HeyReach, by sender account</span></h4>
      <p class="sq-big"><b>${num(sent)}</b> connection requests last week</p>
      <p class="sq-line">${pct}% accepted · ${num(linkedinLast(TEAM, 'replies'))} replies <span>· ${num(total(TEAM, 'sent', thisWeek, tomorrow))} so far this week</span></p>
      ${repBars(TEAM.map((r) => ({ name: r.name, n: linkedinLast([r]) })))}
      <p class="sq-foot">Each rep’s LinkedIn account across all their campaigns, refreshed nightly. As of ${asOf}.</p>
    </section>`;
}

/* ---------- Over time ---------- */
function drawOverTime(el) {
  const periods = UNITS[ui.unit].periods();
  el.innerHTML = `
    <div class="sq-head">
      <h3 class="h2" data-toc="Over Time">Over Time</h3>
      <div class="seg small" role="group" aria-label="Group by">
        ${Object.entries(UNITS).map(([k, u]) => `<button type="button" data-unit="${k}" class="${k === ui.unit ? 'on' : ''}" aria-pressed="${k === ui.unit}">${u.label}</button>`).join('')}
      </div>
    </div>
    <div class="pf-legend sq-legend" role="group" aria-label="Reps on the charts">${SERIES.map((s) => `<button type="button" class="sq-name${ui.hidden.has(s.name) ? ' off' : ''}" data-rep="${s.name}" aria-pressed="${ui.focus === s.name}"><i style="background:${s.color}"></i>${s.name}</button>`).join('')}</div>
    <div class="sq-two">
      ${chartCard('email', 'HubSpot', periods, 'We count each sequence when it starts in HubSpot and credit it to whoever owned the contact at the time. If the contact had no owner, it shows as Unassigned. The GTM leads’ sequences are the same ones that are on Performance.')}
      ${chartCard('sent', 'HeyReach', periods, 'From each rep’s LinkedIn sender account in HeyReach, across all their campaigns. A quarter is the sum of its three months.')}
    </div>
    <section class="sq-card sq-table">
      <label class="sq-show">Show
        <select class="select small-sq" data-metric>${Object.entries(METRICS).map(([k, l]) => `<option value="${k}" ${k === ui.metric ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <span>by rep, ${ui.unit} by ${ui.unit}</span></label>
      ${repTable(periods)}
      <p class="sq-foot">* Still in progress, so this will grow. Shading compares each rep with their own busiest ${ui.unit}.</p>
      <p class="sq-foot sq-how">Click a name, here or above the charts, to make their part of each bar glow. Click it again to stop. Double-click a name to take them off the charts, and double-click again to add them back.${ui.hidden.size ? ` <button type="button" class="link-btn" data-show-all>Add everyone back</button>` : ''}</p>
    </section>`;

  el.querySelectorAll('[data-unit]').forEach((b) => b.addEventListener('click', () => {
    ui.unit = b.dataset.unit;
    drawOverTime(el);
    el.querySelector(`[data-unit="${ui.unit}"]`).focus();
  }));
  el.querySelector('[data-metric]').addEventListener('change', (e) => {
    ui.metric = e.target.value;
    drawOverTime(el);
    el.querySelector('[data-metric]').focus();
  });
  el.querySelectorAll('.sq-chart').forEach(wireTips);
  wireNames(el);
  glow(el);
}

// A click waits a moment, so that a double-click is not also read as two clicks.
function wireNames(el) {
  let timer;
  el.querySelectorAll('[data-rep]').forEach((b) => {
    const name = b.dataset.rep;
    b.addEventListener('click', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { ui.focus = ui.focus === name ? null : name; glow(el); }, 220);
    });
    b.addEventListener('dblclick', (e) => {
      e.preventDefault();
      clearTimeout(timer);
      if (ui.hidden.has(name)) ui.hidden.delete(name); else ui.hidden.add(name);
      if (ui.hidden.has(name) && ui.focus === name) ui.focus = null;
      redraw(el, name);
    });
  });
  el.querySelector('[data-show-all]')?.addEventListener('click', () => { ui.hidden.clear(); redraw(el); });
}

function redraw(el, name) {
  drawOverTime(el);
  if (name) el.querySelector(`.sq-legend [data-rep="${CSS.escape(name)}"]`)?.focus();
}

// The focused rep's parts of each bar glow and the rest fade, and their row in the table is marked.
function glow(el) {
  const on = ui.focus;
  el.querySelectorAll('.sq-chart').forEach((c) => c.classList.toggle('focusing', Boolean(on)));
  el.querySelectorAll('.sq-seg').forEach((r) => r.classList.toggle('glow', r.dataset.rep === on));
  // The number on top of each bar becomes the focused rep's own, in their colour, and goes back to the total after.
  const color = SERIES.find((x) => x.name === on)?.color;
  el.querySelectorAll('.sq-col').forEach((col) => {
    const label = col.querySelector('.sq-sum');
    const mine = col.querySelector('.sq-seg.glow');
    label.textContent = on ? num(Number(mine?.dataset.v || 0)) : label.dataset.total;
    label.classList.toggle('mine', Boolean(on));
    label.style.fill = on ? color : '';
  });
  el.querySelectorAll('[data-rep]').forEach((b) => {
    const me = b.dataset.rep === on;
    if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(me));
    b.closest('tr')?.classList.toggle('glow', me);
  });
}

function chartCard(metric, source, periods, note) {
  const cols = periods.map((p) => {
    const values = SERIES.map((s) => (ui.hidden.has(s.name) ? 0 : total(s.reps, metric, p.from, p.to)));
    return { ...p, values, sum: values.reduce((a, b) => a + b, 0), open: p.to > TODAY };
  });
  // The last column is still going, so compare the two full ones before it.
  const [before, last] = cols.slice(-3, -1);
  const pct = before.sum ? Math.round(((last.sum - before.sum) / before.sum) * 100) : null;
  const change = pct == null || pct === 0 ? 'level' : `<b class="${pct > 0 ? 'up' : 'down'}">${pct > 0 ? 'up' : 'down'} ${Math.abs(pct)}%</b>`;
  return `
    <section class="sq-card">
      <h4>${titleCase(METRICS[metric])} <span>${source}</span></h4>
      <p class="sq-line">Last full ${ui.unit}: <b>${num(last.sum)}</b>, ${change} on the ${ui.unit} before</p>
      ${chart(cols, METRICS[metric])}
      <p class="sq-foot">${note}</p>
    </section>`;
}

// Stacked bars with the total on top. The details for each column show on hover, focus or tap.
function chart(cols, label) {
  const W = 760, H = 320, T = 28, B = 30;
  const slot = W / cols.length;
  const bw = Math.min(64, slot * 0.8);
  const max = Math.max(1, ...cols.map((c) => c.sum));
  const scale = (H - T - B) / max;
  const GAP = 2;
  return `
    <div class="sq-chart">
      <svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${label} by rep, ${ui.unit} by ${ui.unit}">
        <line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" class="pf-grid-line"/>
        ${cols.map((c, i) => {
          const cx = slot * i + slot / 2;
          let base = H - B;
          const segs = c.values.map((v, k) => {
            if (!v) return '';
            const h = v * scale;
            base -= h;
            return `<rect class="sq-seg" data-rep="${SERIES[k].name}" data-v="${v}" x="${cx - bw / 2}" y="${base}" width="${bw}" height="${Math.max(1, h - GAP)}" rx="${Math.min(2, h / 3)}" fill="${SERIES[k].color}" style="--c:${SERIES[k].color}"/>`;
          }).join('');
          const list = c.values.map((v, k) => (v ? `${SERIES[k].name} ${v}` : '')).filter(Boolean).join(', ');
          return `<g class="sq-col" data-i="${i}" tabindex="0" role="img" aria-label="${c.full}${c.open ? ', still going' : ''}: ${c.sum}. ${list}">
            <rect x="${slot * i}" y="0" width="${slot}" height="${H}" class="sq-hit"/>
            <g ${c.open ? 'opacity=".45"' : ''}>${segs}</g>
            <text x="${cx}" y="${base - 8}" text-anchor="middle" class="sq-sum" data-total="${num(c.sum)}">${num(c.sum)}</text>
            <text x="${cx}" y="${H - 8}" text-anchor="middle" class="sq-x">${c.label}${c.open ? '*' : ''}</text>
          </g>`;
        }).join('')}
      </svg>
      ${cols.map((c, i) => {
        // Beside the column, on whichever side has room. Percentages keep it right at any zoom.
        const side = i < cols.length / 2 ? `left:${((i + 1) / cols.length) * 100}%` : `right:${((cols.length - i) / cols.length) * 100}%`;
        return `<div class="sq-tip" data-tip="${i}" style="${side}" aria-hidden="true" hidden>
          <b>${c.full}${c.open ? ' · still going' : ''}</b>
          ${c.values.map((v, k) => (v ? `<span><i style="background:${SERIES[k].color}"></i>${SERIES[k].name}<em>${num(v)}</em></span>` : '')).join('')}
          <span class="sum">Total<em>${num(c.sum)}</em></span></div>`;
      }).join('')}
    </div>`;
}

function wireTips(host) {
  const show = (i) => host.querySelectorAll('.sq-tip').forEach((t) => { t.hidden = t.dataset.tip !== i; });
  host.querySelectorAll('.sq-col').forEach((g) => {
    g.addEventListener('mouseenter', () => show(g.dataset.i));
    g.addEventListener('focus', () => show(g.dataset.i));
    g.addEventListener('click', () => show(g.dataset.i));
    g.addEventListener('blur', () => show(null));
  });
  host.addEventListener('mouseleave', () => show(null));
}

function repTable(periods) {
  const rows = EVERYONE.map((r) => ({ r, values: periods.map((p) => total([r], ui.metric, p.from, p.to)) }));
  const open = (p) => p.to > TODAY;
  return `
    <div class="sq-scroll" tabindex="0" role="region" aria-label="${METRICS[ui.metric]} by rep">
      <table class="sq-reps">
        <thead><tr><th>Rep</th>${periods.map((p) => `<th class="r">${p.full}${open(p) ? '*' : ''}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(({ r, values }) => {
          const max = Math.max(1, ...values);
          return `<tr class="${ui.hidden.has(r.name) ? 'off' : ''}"><th scope="row"><button type="button" class="sq-name" data-rep="${r.name}" aria-pressed="${ui.focus === r.name}" title="${ui.hidden.has(r.name) ? 'Off the charts. Double-click to add back' : 'Click to highlight, double-click to take off the charts'}"><i style="background:${colorOf(r)}"></i>${r.name}</button></th>
            ${values.map((v) => `<td class="r ${v ? '' : 'zero'}" style="${v ? `background:rgba(62,54,238,${((v / max) * 0.25).toFixed(2)})` : ''}">${num(v)}</td>`).join('')}</tr>`;
        }).join('')}</tbody>
        <tfoot><tr><th scope="row">Team</th>${periods.map((p, i) => `<td class="r">${num(rows.reduce((n, x) => n + x.values[i], 0))}</td>`).join('')}</tr></tfoot>
      </table>
    </div>`;
}

/* ---------- Weekly run ---------- */
const initials = (name) => name.replace(/\(.*?\)/g, '').trim().split(/\s+/).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('');

// Whether a rep's weekly run is on. A switch made on the page is kept in this browser.
const isOn = (r, mem) => mem.runOn?.[r.name] ?? Boolean(r.on);

function runRow(r, i, on) {
  return `
    <div class="sq-run ${on ? 'on' : ''}">
      <span class="sq-avatar" aria-hidden="true">${initials(r.name)}</span>
      <div class="sq-who"><button type="button" data-run="${i}" aria-haspopup="dialog">${r.name}</button><span><em>${on ? 'On' : 'Off'}</em>${r.noLinkedin ? ' Email only: no LinkedIn sender' : ''}</span></div>
      <div class="sq-fact"><span>Email, 7 days</span><b>${num(email7([r]))}</b></div>
      <div class="sq-fact"><span>LinkedIn, last week</span><b>${num(linkedinLast([r]))}</b></div>
      <div class="sq-fact"><span>Next week’s list</span><b>${on ? `${listSize(r) * WORKDAYS} people` : 'Off'}</b></div>
      <span class="sq-cap">${EMAIL_CAP * WORKDAYS} email${r.noLinkedin ? '' : ` · ${LINKEDIN_CAP * WORKDAYS} LinkedIn`} a week</span>
    </div>`;
}

// The pop-up behind each row. What was enrolled is kept in this browser, like on the Priority Lead List.
// Enrolling people or going on to their accounts turns the weekly run on.
function openRepRun(r, { toast, drawRuns }) {
  const mem = load();
  const turn = (on) => {
    mem.runOn = { ...mem.runOn, [r.name]: on };
    save(mem);
    drawRuns();
  };
  const channel = (key, sent, cap) => {
    const on = mem.runs?.[r.name]?.[key];
    return { sent: num(sent), cap: cap * WORKDAYS, last: on ? `last enrolled ${fmtDate(fromIso(on))}` : '' };
  };
  openRun({
    name: r.name,
    on: isOn(r, mem),
    list: listSize(r) * WORKDAYS,
    email: channel('email', email7([r]), EMAIL_CAP),
    linkedin: r.noLinkedin ? null : channel('linkedin', linkedinLast([r]), LINKEDIN_CAP),
  }, {
    onAccounts: () => { turn(true); goToMyAccounts(); },
    onSwitch: (on) => { turn(on); openRepRun(r, { toast, drawRuns }); },
    onEnroll: (key, campaign) => {
      mem.runs = { ...mem.runs, [r.name]: { ...mem.runs?.[r.name], [key]: localIso(new Date()) } };
      turn(true);
      toast(`People enrolled in ${campaign}${key === 'email' ? ` for ${r.name}` : ''} (sample data, not sent to HubSpot)`);
    },
  });
}
