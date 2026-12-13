import { ACCOUNTS, REPS, TODAY, isoDate, firmName } from './data.js';
import { downloadCsv } from './shared.js';
import { whyHtml } from './why.js';
import { rng } from './rng.js';
import { createPerformancePivot } from './performancePivot.js';
import { createPeriod, dayNumber, bars } from './period.js';
import { LEAD_SOURCES } from './salesPivot.js';
import { load } from './store.js';
import { funnelView } from './funnel.js';
import { bindTestLog } from './testLog.js';

// The stage charts and GTM team activity cover these days, and each has its own period buttons.
const FIRST_DAY = '2025-01-01';
const LAST_DAY = isoDate(TODAY);
const DAYS = dayNumber(LAST_DAY) - dayNumber(FIRST_DAY);
const period = createPeriod({ storeKey: 'finch-revops-performance-charts', today: LAST_DAY, first: FIRST_DAY, start: 'd30' });

const teamPeriod = createPeriod({ storeKey: 'finch-revops-performance-team', today: LAST_DAY, first: FIRST_DAY, start: 'd30' });

const ui = { book: '', act: 'emails', source: '', meeting: 'discovery' };

const ACTIVITY = { emails: 'Email sequences', linkedin: 'LinkedIn sequences', warm: 'Warm accounts touched', cold: 'Cold accounts touched' };
// One colour per GTM lead, in fixed order (validated: CVD and normal-vision separation pass on white).
const REP_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
const repColor = (rep) => REP_COLORS[REPS.indexOf(rep) % REP_COLORS.length];

// The bars and their table, for the activity and period picked.
function drawTeam(el) {
  const { per, list } = bars(teamPeriod.range());
  const reps = ui.book ? [ui.book] : REPS;
  const counts = pivot.teamActivity(ui.act, list.map((b) => b.range));
  const cols = list.map((b, i) => ({ label: b.label, values: reps.map((r) => counts[i][REPS.indexOf(r)]) }));
  stackedBars(el.querySelector('[data-bars]'), cols, reps, `${ACTIVITY[ui.act]} by ${per.toLowerCase()}`);
  el.querySelector('[data-bars-table]').innerHTML = `<table class="data"><thead><tr><th>${per}</th>${reps.map((r) => `<th class="r">${r}</th>`).join('')}<th class="r">Total</th></tr></thead>
    <tbody>${cols.map((c) => `<tr><td>${c.label}</td>${c.values.map((v) => `<td class="r">${v}</td>`).join('')}<td class="r">${c.values.reduce((a, b) => a + b, 0)}</td></tr>`).join('')}</tbody></table>`;
}

// Stacked bars, one segment per rep, total on top; 2px surface gap between segments.
function stackedBars(host, cols, reps, label) {
  const W = 760, H = 260, L = 34, R = 10, T = 26, B = 30;
  const totals = cols.map((c) => c.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  const slot = (W - L - R) / cols.length;
  const bw = Math.min(46, slot * 0.6);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, Math.ceil(max / 2), max].filter((v, i, a) => a.indexOf(v) === i);
  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
      ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="pf-grid-line"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" class="pf-axis">${t}</text>`).join('')}
      ${cols.map((c, i) => {
        const cx = L + slot * i + slot / 2;
        let base = H - B;
        const segs = c.values.map((v, k) => {
          if (!v) return '';
          const h = (v / max) * (H - T - B);
          const top = base - h;
          const seg = `<rect x="${cx - bw / 2}" y="${top + 1}" width="${bw}" height="${Math.max(0, h - 2)}" rx="3" fill="${repColor(reps[k])}"><title>${reps[k]}: ${v}</title></rect>`;
          base = top;
          return seg;
        }).join('');
        return `<g>${segs}
          ${totals[i] ? `<text x="${cx}" y="${y(totals[i]) - 8}" text-anchor="middle" class="pf-bar-val">${totals[i]}</text>` : ''}
          <text x="${cx}" y="${H - 8}" text-anchor="middle" class="pf-axis">${cols.length > 14 && i % 2 ? '' : c.label}</text></g>`;
      }).join('')}
    </svg>
    <div class="pf-legend">${reps.map((r) => `<span><i style="background:${repColor(r)}"></i>${r}</span>`).join('')}</div>`;
}


// The same way of writing dates as on the period buttons.
const dayLabel = (i) => new Date((dayNumber(FIRST_DAY) + i) * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Walk backwards from today's real value so the last point always matches the other views.
// The last six weeks follow the drift; before that it eases towards where the year started.
const RECENT_DAYS = 44;
function history(key, now, step, drift, early) {
  const r = rng(key);
  const out = [now];
  for (let i = 0; i < DAYS; i++) {
    const noise = (r() - 0.5) * 2 * step;
    out.push(Math.max(0, i < RECENT_DAYS ? out[i] - drift + noise : out[i] + (early - out[i]) * 0.006 + noise));
  }
  return out.reverse().map(Math.round);
}

// How many accounts were at each stage on each day. Whatever is not warmer is Unaware, so every day adds up.
function stageHistory(book, key) {
  const count = (s) => book.filter((a) => a.stage === s).length;
  const warm = [['Aware', 0.012, 0.35], ['Engaged', -0.01, 0.5], ['Hot', 0, 0.25]].map(([name, drift, early]) => {
    const now = count(name);
    const scale = Math.max(1, now);
    return { name, series: history(`${key}-${name}`, now, Math.max(1, scale * 0.02), scale * drift, now * early) };
  });
  return [{ name: 'Unaware', series: warm[0].series.map((_, i) => book.length - warm.reduce((sum, s) => sum + s.series[i], 0)) }, ...warm];
}

// The four stage charts and their table, for the period picked.
function drawStages(host, stages) {
  const [start, end] = period.range().map((d) => dayNumber(d) - dayNumber(FIRST_DAY));
  const cut = (a) => a.slice(start, end + 1);
  const labels = cut(Array.from({ length: DAYS + 1 }, (_, i) => dayLabel(i)));
  const int = (v) => v.toLocaleString();
  const shown = stages.map((s) => ({ name: s.name, values: cut(s.series) }));
  const change = (v) => { const d = v[v.length - 1] - v[0]; return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${int(Math.abs(d))}`; };
  const open = host.querySelector('details')?.open;
  host.innerHTML = `
    <div class="pf-grid four">
      ${shown.map((s) => `
        <div class="pf-card">
          <div class="pf-name">${s.name}</div>
          <div class="pf-val">${int(s.values[s.values.length - 1])} <span>${change(s.values)}</span></div>
          <div class="pf-chart"></div>
        </div>`).join('')}
    </div>
    <details class="pf-table" ${open ? 'open' : ''}>
      <summary><span class="caret" aria-hidden="true">▶</span> The same numbers as a table</summary>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Day</th>${shown.map((s) => `<th class="r">${s.name}</th>`).join('')}</tr></thead>
        <tbody>${labels.map((d, k) => `<tr><td>${d}</td>${shown.map((s) => `<td class="r">${int(s.values[k])}</td>`).join('')}</tr>`).reverse().join('')}</tbody>
      </table></div>
    </details>`;
  host.querySelectorAll('.pf-chart').forEach((c, i) => lineChart(c, shown[i].values, labels, int, shown[i].name === 'Unaware'));
}

// The Analysis Table, made the first time the page opens. It covers every GTM lead, whatever Book is set to.
let pivot;

export function renderPerformance(el) {
  pivot ||= createPerformancePivot(bookedByDates());
  const book = ACCOUNTS.filter((a) => !ui.book || a.owner === ui.book);
  const bookKey = ui.book || 'all';

  const stages = stageHistory(book, bookKey);

  el.innerHTML = `
    <h1>Performance</h1>
    ${whyHtml('performance')}
    ${pivot.view()}

    <h2 class="h2 q-h">How deals move from stage to stage</h2>
    <p class="section-desc">The percentage of law firms that move from each stage to the next, and where we win and lose the most.</p>
    ${funnelView(pivot.leads, load())}

    <h2 class="h2 q-h">Log of tests and results</h2>
    <p class="section-desc">What we tried to move more deals forward, and what happened. We can measure which tests make the biggest difference and where to invest our resources.</p>
    <div data-tests></div>

    <section class="pf-moves" aria-labelledby="pf-moves">
      <div class="section-head"><h2 id="pf-moves">Accounts by stage</h2></div>
      <p class="section-desc">How many accounts are at each stage and how that has changed over the time period you pick.</p>
      ${period.view()}
      <div class="q-filters">
        <label class="q-filter"><span>Book</span>
          <select class="select small-sq" data-f="book"><option value="">Everyone</option>${REPS.map((r) => `<option ${r === ui.book ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      </div>
      <div data-stages></div>
    </section>

    <section class="pf-team">
    <h2 class="h2 q-h">GTM team activity</h2>
    ${teamPeriod.view()}
    <div class="pf-switches">
      <div class="seg small" role="group" aria-label="Activity">
        ${Object.entries(ACTIVITY).map(([k, l]) => `<button type="button" data-act="${k}" class="${k === ui.act ? 'on' : ''}" aria-pressed="${k === ui.act}">${l}</button>`).join('')}
      </div>
    </div>
    <div class="pf-card pf-bars" data-bars></div>
    <details class="pf-table">
      <summary><span class="caret" aria-hidden="true">▶</span> ${ACTIVITY[ui.act]} as a table</summary>
      <div class="table-wrap" data-bars-table></div>
    </details>
    </section>
    <p class="mx-foot" style="max-width:900px">These are the same sequences that are counted in the Analysis Table. Warm and cold show the number of accounts we reached out to, so an account that was called, emailed, or messaged several times only counts once in each bar. Warm means the account is above Unaware today, not on the day we reached out.</p>

    <h2 class="h2 q-h">Who we are meeting, by influence</h2>
    <div class="pf-card pf-bars">
      <div class="pf-name">People met per month</div>
      <div data-met></div>
      <p class="mx-foot">Click a band to download the people in it.</p>
      <p class="mx-foot">${MONTHS[MONTHS.length - 1]} is still in progress.</p>
    </div>
    <p class="mx-foot" style="max-width:900px">This chart counts people, so someone we met three times in a month only counts once. No seat means the person is not part of the Buying Committee or has not been reviewed yet. More than half of the people we meet have no seat, so the three roles do not show the full picture.</p>

    <h2 class="h2 q-h">Meetings booked, and what earned them</h2>
    <p class="section-desc">Pick a type of meeting, and what earned it.</p>
    <div class="pf-switches pf-meetings" data-meetings></div>
    <div class="pf-card pf-bars">
      <div class="pf-name" data-disc-title></div>
      <div data-disc></div>
      <p class="mx-foot">Click a band to download the deals in it.</p>
      <p class="mx-foot">${MONTHS[MONTHS.length - 1]} is still in progress.</p>
    </div>
    <div class="pf-grid three" data-disc-stats></div>
    <p class="mx-foot" style="max-width:900px">These are deals by the date each meeting was booked, so implementation calls and reviews with signed clients are not included. A security or pricing meeting is credited to whatever earned the deal its discovery meeting. Signal-led means the account was already above Unaware when its discovery meeting was booked. Cold means it was not. Not scored yet means the account did not have a stage at that point. The stage is our own score, not the one in HubSpot. The Analysis Table only counts discovery meetings.</p>
  `;

  pivot.bind(el);
  bindTestLog(el.querySelector('[data-tests]'));

  const met = MONTHS.map((m, i) => ({ label: i === 0 ? `${m} 2026` : m, values: peopleMet(ui.book, i) }));
  bandChart(el.querySelector('[data-met]'), met, SEATS, 'People met per month by influence', (mi, si) => downloadCsv(`people-met-${MONTHS[mi].toLowerCase()}-${SEATS[si].name.toLowerCase().replace(/ /g, '-')}.csv`,
    ['Person', 'Law firm', 'Seat', 'Month'], metPeople(ui.book, mi, si).map((p) => [p.name, p.company, SEATS[si].name, `${MONTHS[mi]} 2026`])));
  drawDiscovery(el);
  drawTeam(el);
  teamPeriod.bind(el.querySelector('.pf-team'), () => drawTeam(el));

  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { ui.act = b.dataset.act; renderPerformance(el); }));
  // The options are redrawn with the chart, so the one just used gets the keyboard back.
  const pick = (change, again) => { Object.assign(ui, change); drawDiscovery(el); el.querySelector(again).focus(); };
  const meetings = el.querySelector('[data-meetings]');
  meetings.addEventListener('click', (e) => {
    const b = e.target.closest('[data-meeting]');
    if (b) pick({ meeting: b.dataset.meeting }, `[data-meeting="${b.dataset.meeting}"]`);
  });
  meetings.addEventListener('change', (e) => { if (e.target.matches('[data-source]')) pick({ source: e.target.value }, '[data-source]'); });

  const charts = el.querySelector('[data-stages]');
  drawStages(charts, stages);
  period.bind(el.querySelector('.pf-moves'), () => drawStages(charts, stages));

  el.querySelectorAll('[data-f]').forEach((sel) => sel.addEventListener('change', () => {
    ui[sel.dataset.f] = sel.value;
    renderPerformance(el);
  }));
}

// One series: a 2px line, min and max on the y axis, first and last day on the x axis,
// a dot on today's value, and a crosshair with the value on hover.
function lineChart(host, values, labels, fmt, muted = false) {
  const W = 400, H = 150, L = 46, R = 10, T = 10, B = 24;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (i) => L + (values.length > 1 ? i / (values.length - 1) : 0.5) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / span) * (H - T - B);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  const stroke = muted ? 'var(--faint)' : 'var(--ink)';

  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="From ${fmt(values[0])} on ${labels[0]} to ${fmt(values[last])} on ${labels[last]}">
      <line x1="${L}" x2="${W - R}" y1="${y(max)}" y2="${y(max)}" class="pf-grid-line"/>
      <line x1="${L}" x2="${W - R}" y1="${y(min)}" y2="${y(min)}" class="pf-grid-line"/>
      <text x="${L - 8}" y="${y(max) + 4}" text-anchor="end" class="pf-axis">${fmt(max)}</text>
      <text x="${L - 8}" y="${y(min) + 4}" text-anchor="end" class="pf-axis">${fmt(min)}</text>
      <text x="${L}" y="${H - 4}" class="pf-axis">${labels[0]}</text>
      <text x="${W - R}" y="${H - 4}" text-anchor="end" class="pf-axis">${labels[last]}</text>
      <polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      <circle cx="${x(last)}" cy="${y(values[last])}" r="4" fill="${stroke}" stroke="var(--card)" stroke-width="2"/>
      <g class="pf-hover" visibility="hidden">
        <line class="pf-cross" y1="${T}" y2="${H - B}"/>
        <circle r="4" fill="${stroke}" stroke="var(--card)" stroke-width="2"/>
      </g>
      <rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" class="pf-hit"/>
    </svg>
    <div class="pf-tip" hidden></div>`;

  const svg = host.querySelector('svg');
  const g = host.querySelector('.pf-hover');
  const tip = host.querySelector('.pf-tip');
  const show = (clientX) => {
    const box = svg.getBoundingClientRect();
    const sx = ((clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(last, Math.round(((sx - L) / (W - L - R)) * last)));
    g.setAttribute('visibility', 'visible');
    g.querySelector('line').setAttribute('x1', x(i));
    g.querySelector('line').setAttribute('x2', x(i));
    g.querySelector('circle').setAttribute('cx', x(i));
    g.querySelector('circle').setAttribute('cy', y(values[i]));
    tip.hidden = false;
    tip.innerHTML = `<span>${labels[i]}</span> <b>${fmt(values[i])}</b>`;
    const px = (x(i) / W) * box.width;
    tip.style.left = `${Math.min(Math.max(px, 50), box.width - 50)}px`;
  };
  const hide = () => { g.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  const hit = host.querySelector('.pf-hit');
  hit.addEventListener('pointermove', (e) => show(e.clientX));
  hit.addEventListener('pointerleave', hide);
}

// ---- Meetings: people met by seat, discovery meetings by origin (sample data, Jan to Dec 2026) ----
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Ordered seats, darkest for the decision maker; one family of Finch blue so the order reads.
const SEATS = [
  { name: 'Decision maker', color: '#231c96' },
  { name: 'Buyer', color: '#6b64f1' },
  { name: 'Influencer', color: '#b3b0f7' },
  { name: 'No seat', color: '#e2e2ec' },
];
const ORIGINS = [
  { name: 'Signal-led', color: '#3e36ee' },
  { name: 'Cold', color: '#a19df5' },
  { name: 'Not scored yet', color: '#e2e2ec' },
];
const bookShare = (book) => (book ? 1 / REPS.length : 1);

function peopleMet(book, mi) {
  const r = rng(`met-${book || 'all'}-${mi}`);
  const total = Math.round((230 + mi * 14 + r() * 80) * (mi === 11 ? 0.5 : 1) * bookShare(book));
  const dm = Math.round(total * (0.1 + r() * 0.08));
  const buyer = Math.round(total * (0.1 + r() * 0.06));
  const inf = Math.round(total * (0.08 + r() * 0.1));
  return [dm, buyer, inf, Math.max(0, total - dm - buyer - inf)];
}

function metPeople(book, mi, si) {
  const n = peopleMet(book, mi)[si];
  return Array.from({ length: n }, (_, k) => {
    const idx = ((mi * 409 + si * 131 + k * 37) % ACCOUNTS.length);
    const a = ACCOUNTS[idx];
    const p = a.people[k % a.people.length];
    return { name: p.name, company: a.name };
  });
}

// Nothing could be judged until October; after that, a share is signal-led or cold.
function discovery(book, mi) {
  const r = rng(`disc-${book || 'all'}-${mi}`);
  const total = Math.round((40 + r() * 90 + (mi === 7 ? 110 : 0) + (mi === 9 ? 100 : 0)) * (mi === 11 ? 0.25 : 1) * bookShare(book));
  if (mi < 9) return [0, 0, total];
  const signal = Math.round(total * (mi === 9 ? 0.02 : 0.12 + r() * 0.06));
  const cold = Math.round(total * (mi === 9 ? 0.04 : 0.15 + r() * 0.08));
  return [signal, cold, Math.max(0, total - signal - cold)];
}

// What can earn a meeting, and how often it does: the lead sources in the Analysis Table on Activity Mapping,
// plus people who looked around the website or signed up on it.
const EARNED = { 'Email outbound': 20, 'LinkedIn message': 15, 'Cold call': 13, 'Website signup page': 12, 'Google Ads': 9, 'SEO / organic': 7, 'Website visit': 6, 'Social media': 5, 'Attorney referral': 5, 'Former client referral': 4, TV: 2, Billboards: 2 };
const SOURCE_NAMES = { 'LinkedIn message': 'LinkedIn messaging' };
const EARNED_BY = [...new Set([...Object.keys(EARNED), ...LEAD_SOURCES])];

// The meetings behind discovery(), one by one, each with what earned it.
function deals(book, mi) {
  const r = rng(`earned-${book || 'all'}-${mi}`);
  const all = EARNED_BY.reduce((sum, s) => sum + (EARNED[s] || 1), 0);
  return discovery(book, mi).flatMap((n, si) => Array.from({ length: n }, (_, k) => {
    let x = r() * all;
    const source = EARNED_BY.find((s) => (x -= EARNED[s] || 1) < 0) || EARNED_BY[0];
    return { company: firmName(((mi * 97 + si * 31 + k * 13) % 1500) + 1), si, k, source };
  }));
}

// The types of meeting in the sales process, and how often a deal goes on to each from the one before,
// close to the percentages in How deals move from stage to stage.
const MEETINGS = { discovery: 'Discovery', security: 'Security', pricing: 'Pricing', all: 'All meetings' };
const GOES_ON = { security: 0.54, pricing: 0.66 };

// Every meeting booked in 2026, with its type and the month (m) it was booked in. A later meeting is booked in
// the same month as the one before it or the next, and December so far only has room for some of them.
function meetingsBooked(book) {
  const now = MONTHS.length - 1;
  const before = discovery(book, now - 1).map((v) => Math.round(v * 0.3)); // as in bookedLast30()
  return MONTHS.flatMap((_, mi) => deals(book, mi).flatMap((d) => {
    const out = [{ ...d, type: 'discovery', m: mi, recent: mi === now || (mi === now - 1 && d.k < before[d.si]) }];
    const r = rng(`next-${book || 'all'}-${mi}-${d.si}-${d.k}`);
    let m = mi;
    for (const type of ['security', 'pricing']) {
      const on = r() < GOES_ON[type];
      const later = r() < 0.5 ? 1 : 0;
      const room = r();
      m += later;
      if (!on || m > now || (m === now && room > 0.3)) break;
      out.push({ ...d, type, m, recent: m === now || (m === now - 1 && room < 0.3) });
    }
    return out;
  }));
}

// The options, the chart and the three figures, for the type of meeting and what earned it.
function drawDiscovery(el) {
  const ofType = meetingsBooked(ui.book).filter((d) => ui.meeting === 'all' || d.type === ui.meeting);
  const picked = ofType.filter((d) => !ui.source || d.source === ui.source);
  const split = (list) => ORIGINS.map((_, si) => list.filter((d) => d.si === si).length);
  const nameOf = (s) => SOURCE_NAMES[s] || s;
  const option = (s, label) => `<option value="${s}" ${s === ui.source ? 'selected' : ''}>${label} (${ofType.filter((d) => !s || d.source === s).length.toLocaleString()})</option>`;
  el.querySelector('[data-meetings]').innerHTML = `
    <div class="seg small" role="group" aria-label="Type of meeting">
      ${Object.entries(MEETINGS).map(([k, l]) => `<button type="button" data-meeting="${k}" class="${k === ui.meeting ? 'on' : ''}" aria-pressed="${k === ui.meeting}">${l}</button>`).join('')}
    </div>
    <label class="q-filter"><span>Earned by</span>
      <select class="select small-sq" data-source>${option('', 'Everything')}${EARNED_BY.map((s) => option(s, nameOf(s))).join('')}</select></label>`;
  const title = ui.meeting === 'all' ? 'All meetings booked per month' : `${MEETINGS[ui.meeting]} meetings booked per month`;
  el.querySelector('[data-disc-title]').textContent = [title, nameOf(ui.source)].filter(Boolean).join(' · ');
  const months = MONTHS.map((_, m) => picked.filter((d) => d.m === m));
  bandChart(el.querySelector('[data-disc]'), months.map((list, i) => ({ label: i === 0 ? `${MONTHS[i]} 2026` : MONTHS[i], values: split(list) })), ORIGINS, `${title} by origin`, (mi, si) => downloadCsv(
    `${['meetings', ui.meeting, MONTHS[mi], ORIGINS[si].name, nameOf(ui.source)].filter(Boolean).join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
    ['Deal', 'Meeting', 'Origin', 'Earned by', 'Month'], months[mi].filter((d) => d.si === si).map((d) => [d.company, MEETINGS[d.type], ORIGINS[si].name, nameOf(d.source), `${MONTHS[mi]} 2026`])));
  const last30 = split(picked.filter((d) => d.recent));
  const judged = last30[0] + last30[1];
  el.querySelector('[data-disc-stats]').innerHTML = `
    <div class="stat"><span>SIGNAL-LED</span><b>${last30[0]}</b><small>${judged ? `${Math.round((last30[0] / judged) * 100)}% of the ${judged} that could be judged` : 'none that could be judged'}</small></div>
    <div class="stat"><span>COLD</span><b>${last30[1]}</b><small>the account had no stage when it was booked</small></div>
    <div class="stat"><span>BOOKED IN THE LAST 30 DAYS</span><b>${last30[0] + last30[1] + last30[2]}</b><small>${last30[2]} with no stage to judge them by</small></div>`;
}

// This month so far, and the last part of the month before.
function bookedLast30(book) {
  const before = discovery(book, MONTHS.length - 2);
  return discovery(book, MONTHS.length - 1).map((v, k) => v + Math.round(before[k] * 0.3));
}

// Meetings booked between two days, for the Analysis Table: the totals of the chart month by month, with
// the last 30 days adding up to the figure below it. 2025 is before the chart starts, so it is made up here.
function bookedByDates() {
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const now = MONTHS.length - 1;
  const day = (y, m, d) => isoDate(new Date(y, m, d, 12));
  const out = MONTHS.map((_, m) => ({ from: day(2025, m, 1), to: day(2025, m + 1, 0), count: Math.round(30 + m * 2 + rng(`disc-2025-${m}`)() * 30) }));
  for (let m = 0; m < now - 1; m++) out.push({ from: day(2026, m, 1), to: day(2026, m + 1, 0), count: sum(discovery('', m)) });
  const thisMonth = sum(discovery('', now));
  const recent = sum(bookedLast30('')) - thisMonth;
  const cut = TODAY.getDate() - 29;
  out.push({ from: day(2026, now - 1, 1), to: day(2026, now, cut - 1), count: sum(discovery('', now - 1)) - recent });
  out.push({ from: day(2026, now, cut), to: day(2026, now, 0), count: recent });
  out.push({ from: day(2026, now, 1), to: isoDate(TODAY), count: thisMonth });
  return out;
}

// Stacked monthly bars: one band per series, total on top, 2px surface gap between bands,
// legend below, and each band clickable.
function bandChart(host, cols, series, label, onBand) {
  const W = 900, H = 280, L = 30, R = 10, T = 28, B = 30;
  const totals = cols.map((c) => c.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  const slot = (W - L - R) / cols.length;
  const bw = Math.min(54, slot * 0.62);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  host.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
      <line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="pf-grid-line"/>
      <text x="${L - 8}" y="${H - B + 4}" text-anchor="end" class="pf-axis">0</text>
      ${cols.map((c, i) => {
        const cx = L + slot * i + slot / 2;
        let base = H - B;
        const bands = c.values.map((v, k) => {
          if (!v) return '';
          const h = (v / max) * (H - T - B);
          const top = base - h;
          const rect = `<rect class="pf-band" data-band="${i}|${k}" x="${cx - bw / 2}" y="${top + 1}" width="${bw}" height="${Math.max(1, h - 2)}" fill="${series[k].color}" tabindex="0" role="button" aria-label="${c.label}, ${series[k].name}: ${v}. Download"><title>${c.label} · ${series[k].name}: ${v}</title></rect>`;
          base = top;
          return rect;
        }).join('');
        return `<g>${bands}
          <text x="${cx}" y="${y(totals[i]) - 8}" text-anchor="middle" class="pf-bar-val">${totals[i]}</text>
          <text x="${cx}" y="${H - 8}" text-anchor="middle" class="pf-axis">${c.label}</text></g>`;
      }).join('')}
    </svg>
    <div class="pf-legend">${series.map((x) => `<span><i style="background:${x.color}"></i>${x.name}</span>`).join('')}</div>`;
  host.querySelectorAll('[data-band]').forEach((b) => {
    const go = () => { const [mi, si] = b.dataset.band.split('|').map(Number); onBand(mi, si); };
    b.addEventListener('click', go);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
}
