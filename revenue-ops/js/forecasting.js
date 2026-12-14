// Forecasting & client management page: revenue for the period picked,
// drawn over a lighter forecast series, with a line for the same days a year
// earlier. The chart follows the clock: today fills in as it goes, and the
// page refreshes every minute.
import { createPeriod, dayNumber, bars } from '../../js/period.js';
import { rng } from '../../js/rng.js';

// SAMPLE DATA (made up, hypothetical): replace with real figures (USD).
// `full` is the fake full-month actual, shared out over the days of the month.
// Revenue grows 10x from January to November and totals about $10M by
// Dec 10, 2026.
const MONTHS = [
  { m: 'Jan', full: 205000, forecast: 205000 },
  { m: 'Feb', full: 270000, forecast: 260000 },
  { m: 'Mar', full: 320000, forecast: 330000 },
  { m: 'Apr', full: 430000, forecast: 415000 },
  { m: 'May', full: 510000, forecast: 530000 },
  { m: 'Jun', full: 675000, forecast: 650000 },
  { m: 'Jul', full: 790000, forecast: 830000 },
  { m: 'Aug', full: 1060000, forecast: 1035000 },
  { m: 'Sep', full: 1320000, forecast: 1305000 },
  { m: 'Oct', full: 1630000, forecast: 1660000 },
  { m: 'Nov', full: 2050000, forecast: 1990000 },
  { m: 'Dec', full: 2420000, forecast: 2360000 },
];

// The two years before, by month. This year's forecast comes to 12 times last year, and last year to
// 10 times the year before. That first year grows to $41.7k a month by December.
const LAST_YEAR = [44000, 48000, 53000, 58000, 64000, 70000, 77000, 85000, 95000, 108000, 124000, 138000];
const LAST_FORECAST = [42000, 50000, 52000, 60000, 63000, 72000, 75000, 88000, 93000, 111000, 121000, 133000];
const FIRST_YEAR = [80, 150, 260, 450, 800, 1400, 2500, 4350, 7650, 13500, 23560, 41700];
const FIRST_FORECAST = [100, 200, 200, 400, 800, 1300, 2600, 4200, 8000, 13000, 24500, 40000];

// Revenue and forecast by how many years ago it was. There is nothing before the first year.
const ACTUALS = [MONTHS.map((d) => d.full), LAST_YEAR, FIRST_YEAR];
const FORECASTS = [MONTHS.map((d) => d.forecast), LAST_FORECAST, FIRST_FORECAST];

// Headline revenue to date. Not recurring revenue, since clients pay per case.
const TO_DATE = 10000000;

const REFRESH_MS = 60 * 1000;
let timer = null;

const pad = (n) => String(n).padStart(2, '0');
const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sum = (list, of) => list.reduce((s, d) => s + of(d), 0);

// How a month's revenue falls on its days: a little up and down, always adding up to the month.
const shares = new Map();
function dayShare(year, month, day) {
  const key = `${year}-${month}`;
  if (!shares.has(key)) {
    const rand = rng(`revenue-${key}`);
    const weights = Array.from({ length: new Date(year, month + 1, 0).getDate() }, () => 0.75 + rand() * 0.5);
    const total = sum(weights, (w) => w);
    shares.set(key, weights.map((w) => w / total));
  }
  return shares.get(key)[day - 1] ?? 0;
}

// Actual and forecast revenue between two days, and revenue on the same days a year earlier.
function revenueBetween([from, to], now) {
  const today = isoLocal(now);
  const out = { actual: 0, forecast: 0, lastYear: 0 };
  for (let n = dayNumber(from); n <= dayNumber(to); n++) {
    const iso = new Date(n * 86400000).toISOString().slice(0, 10);
    const [y, m, d] = iso.split('-').map(Number);
    const ago = now.getFullYear() - y;
    const i = m - 1;
    const gone = iso === today ? (now.getHours() * 60 + now.getMinutes()) / 1440 : 1; // share of the day gone by
    out.actual += ACTUALS[ago][i] * dayShare(y, i, d) * gone;
    out.forecast += FORECASTS[ago][i] / new Date(y, m, 0).getDate();
    out.lastYear += (ACTUALS[ago + 1]?.[i] ?? 0) * dayShare(y - 1, i, d);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v)]));
}

// A whole year: the forecast for this year, since it isn't over, and what came in for the others.
const yearTotal = (ago) => sum((ago ? ACTUALS : FORECASTS)[ago], (v) => v);
// How many times bigger a year is than the one before it, or null for the first.
const growthOf = (ago) => (ACTUALS[ago + 1] ? yearTotal(ago) / yearTotal(ago + 1) : null);
const times = (v) => `${Number(v.toFixed(1))}×`;

// One bar per year when all three are picked. This year's forecast is for the whole year, so that
// the bars show the same growth as the box above them.
function yearCols(now) {
  const [from, to] = period.range();
  const year = now.getFullYear();
  if (from !== `${year - 2}-01-01` || to < `${year}-01-01`) return null;
  return [2, 1, 0].map((ago) => {
    const range = [`${year - ago}-01-01`, ago ? `${year - ago}-12-31` : to];
    return { range, label: String(year - ago), ...revenueBetween(range, now), forecast: sum(FORECASTS[ago], (v) => v), current: !ago, total: yearTotal(ago), growth: growthOf(ago) };
  });
}

// This year's revenue so far and its full-year forecast, which the Customers section shares out
// between the customers so that its totals match the graph.
export function thisYear(now = new Date()) {
  return { current: revenueBetween([`${now.getFullYear()}-01-01`, isoLocal(now)], now).actual, expected: yearTotal(0), lastYear: yearTotal(1) };
}

// Every case opened so far, worked out from the revenue: one each time another flat fee comes in. The cases
// on Activity Mapping by Cases are made from these, so they always match the graph.
// n: the case's number since the first one. back: how many days ago it was opened.
export function casesOpened(fee, days, now = new Date()) {
  const today = dayNumber(isoLocal(now));
  const list = [];
  let revenue = 0, n = 0;
  for (let d = dayNumber(`${now.getFullYear() - 2}-01-01`); d <= today; d++) {
    const iso = new Date(d * 86400000).toISOString().slice(0, 10);
    revenue += revenueBetween([iso, iso], now).actual;
    for (; (n + 1) * fee <= revenue; n++) if (today - d < days) list.push({ n, back: today - d });
  }
  return list;
}

// What the page shows at a given moment, for the period picked.
let period = null;
function snapshot(now = new Date()) {
  const years = yearCols(now);
  if (years) return { per: 'Year', cols: years, now };
  const { per, list } = bars(period.range(), { maxDays: 31, wholeWeeks: true });
  const today = isoLocal(now);
  const cols = list.map((b) => ({ ...b, ...revenueBetween(b.range, now), current: b.range[1] === today }));
  return { per, cols, now };
}

const money = (v) => v === 0 ? '$0' : '$' + (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v < 1e4 ? Number((v / 1000).toFixed(1)) + 'k' : Math.round(v / 1000) + 'k');
const moneyFull = (v) => '$' + v.toLocaleString('en-US');

const dayText = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const rangeText = ([from, to]) => (from === to ? dayText(from) : `${dayText(from)} to ${dayText(to)}`);

const isWholeMonth = ([from, to]) => from.endsWith('-01') && new Date(Date.parse(`${to}T00:00:00Z`) + 86400000).getUTCDate() === 1;

function niceMax(v) {
  const mag = 10 ** Math.floor(Math.log10(v));
  const nice = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((n) => n * mag >= v);
  return nice * mag;
}

// Drawn at the pixel width it is shown at, so text stays readable at
// every window size; redrawn whenever that width changes.
function chartSvg({ per, cols }, W = 760) {
  const H = W < 480 ? 220 : W < 700 ? 260 : 300;
  const byYear = per === 'Year';
  const padL = 50, padR = 4, padT = byYear ? 46 : 12, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = niceMax(Math.max(1, ...cols.map((d) => Math.max(d.actual, d.forecast, d.lastYear))));
  const y = (v) => padT + plotH - (v / max) * plotH;
  const slot = plotW / cols.length;
  const fW = Math.min(byYear ? 120 : 44, slot * 0.72);  // forecast bar (lighter, wider)
  const aW = fW * 0.55;                   // actual bar (solid, inside it)
  const ticks = (H < 260 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((t) => t * max);
  // Too tight for "Jan 2026": use "Jan", then "J". Days and weeks skip some labels instead.
  const label = (d) => (per !== 'Month' || slot >= 60 ? d.label : d.label.slice(0, slot < 30 ? 1 : 3));
  const every = Math.ceil((per === 'Month' ? 12 : 46) / slot);
  const hasLastYear = !byYear && cols.some((d) => d.lastYear);
  const barTop = (d) => y(Math.max(d.actual, d.forecast));

  // Bar with 4px rounded top, square at the baseline.
  const bar = (x, w, v, cls) => {
    const top = y(v), base = y(0), r = Math.min(4, (base - top) / 2, w / 2);
    if (base - top <= 0) return '';
    return `<path class="${cls}" d="M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z"/>`;
  };

  return `
  <svg class="rev-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue by ${per.toLowerCase()}, actual against forecast">
    ${ticks.map((t) => `
      <line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/>
      <text class="axis" x="${padL - 8}" y="${y(t) + 4}" text-anchor="end">${money(t)}</text>`).join('')}
    ${cols.map((d, i) => {
      const cx = padL + slot * i + slot / 2;
      return `
      <g class="col${d.current ? ' current' : ''}" data-i="${i}">
        <rect class="hit" x="${cx - slot / 2}" y="${padT}" width="${slot}" height="${plotH}"/>
        ${bar(cx - fW / 2, fW, d.forecast, 'fc')}
        ${bar(cx - aW / 2, aW, d.actual, 'ac')}
        <text class="axis${d.current ? ' now' : ''}" x="${cx}" y="${H - 8}" text-anchor="middle">${i % every ? '' : label(d)}</text>
        ${byYear ? `<text class="yr-total" x="${cx}" y="${barTop(d) - 10}" text-anchor="middle">${money(d.total)}${d.current ? ' forecast' : ''}</text>` : ''}
        ${d.growth ? `<text class="yr-growth" x="${cx}" y="${barTop(d) - 28}" text-anchor="middle">${times(d.growth)}</text>` : ''}
      </g>`;
    }).join('')}
    ${!hasLastYear ? '' : `<g class="ly" aria-hidden="true">
      <path class="ly-line" d="${cols.map((d, i) => `${i ? 'L' : 'M'}${padL + slot * i + slot / 2},${y(d.lastYear)}`).join(' ')}"/>
      ${cols.map((d, i) => `<circle class="ly-dot" cx="${padL + slot * i + slot / 2}" cy="${y(d.lastYear)}" r="${slot < 30 ? 3.5 : 4.5}"/>`).join('')}
    </g>`}
  </svg>`;
}

// The four boxes are about the whole year, so they stay the same whatever period is picked.
function yearFacts(now) {
  const closed = MONTHS.slice(0, now.getMonth());
  const last = closed[closed.length - 1];
  return {
    last,
    growth: closed.length > 1 ? last.full / MONTHS[0].full : null, // last full month against January
    fullYear: sum(MONTHS, (d) => d.forecast),
    vs: closed.length ? (sum(closed, (d) => d.full) / sum(closed, (d) => d.forecast) - 1) * 100 : null,
  };
}

// The growth box: how many times bigger last year and this year's forecast are than the year before.
function growthHtml(now) {
  const year = now.getFullYear();
  return `
        <div><span class="k-label">Year over year growth <small>(${year - 1} → ${year} forecast)</small></span>
          <span class="k-val">${times(growthOf(1))} <span class="k-arrow" role="img" aria-label="increasing to">→</span> ${times(growthOf(0))}</span></div>`;
}

// When only the first year is picked, say how far it got.
function firstYearText(now) {
  const year = String(now.getFullYear() - 2);
  const [from, to] = period.range();
  return from.startsWith(year) && to === `${year}-12-31` ? `. Grew to <b>${money(FIRST_YEAR[11])} a month</b> by December ${year}` : '';
}

function bodyHtml(snap) {
  const { per, cols, now } = snap;
  const { actual, forecast } = revenueBetween(period.range(), now);
  const { last, growth, fullYear, vs } = yearFacts(now);
  const updated = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `
      <div class="card-head">
        <div>
          <p class="sub" aria-live="polite"><b>${money(actual)}</b> actual compared to <b>${money(forecast)}</b> forecast, ${rangeText(period.range())}${firstYearText(now)}</p>
          <p class="hypo">* These numbers are hypothetical.</p>
        </div>
      </div>

      <div class="kpis five">
        <div><span class="k-label">Revenue to date</span><span class="k-val">${money(TO_DATE).replace('.00M', 'M')}</span></div>
        <div><span class="k-label">Monthly revenue growth <small>${growth == null ? '' : `(Jan → ${last.m})`}</small></span>
          <span class="k-val">${growth == null ? 'N/A' : `${growth.toFixed(1)}×`}</span></div>
        <div><span class="k-label">Full-year forecast</span><span class="k-val">${money(fullYear)}</span></div>
        <div><span class="k-label">YTD vs forecast <small>(closed months)</small></span>
          <span class="k-val">${vs == null ? 'N/A' : `${vs >= 0 ? '+' : '−'}${Math.abs(vs).toFixed(1)}%`}</span></div>${growthHtml(now)}
      </div>

      <div class="chart-wrap">
        ${chartSvg(snap)}
        <div class="tip" hidden></div>
      </div>
      <div class="legend">
        <span><i class="sw ac"></i>Actual</span>
        <span><i class="sw fc"></i>Forecast</span>
        ${per !== 'Year' && cols.some((d) => d.lastYear) ? '<span><i class="sw-line"></i>A year earlier</span>' : ''}
      </div>
      <p class="note">Sample data.${cols.some((d) => d.current) ? ' Today is still filling in.' : ''} Updated ${updated}</p>`;
}

export function forecastingView() {
  const now = new Date();
  period = createPeriod({ storeKey: 'finch-revops-forecasting-period', today: isoLocal(now), first: `${now.getFullYear() - 2}-01-01`, start: 'ytd', allYears: true });
  return `
    <section class="card rev-card">
      <div class="rev-top">
        <h2>Revenue</h2>
        ${period.view()}
      </div>
      <div class="rev-body">${bodyHtml(snapshot(now))}</div>
    </section>`;
}

let resizeObs = null;

function bindChart(card, snap) {
  const { per, cols } = snap;
  const wrap = card.querySelector('.chart-wrap');
  const tip = wrap.querySelector('.tip');
  let drawnWidth = 0;

  const draw = () => {
    const w = Math.floor(wrap.clientWidth);
    if (!w || w === drawnWidth) return;
    drawnWidth = w;
    tip.hidden = true;
    wrap.querySelector('.rev-chart').outerHTML = chartSvg(snap, w);
  };

  const show = (g) => {
    const d = cols[Number(g.dataset.i)];
    const diff = d.actual - d.forecast;
    const title = per === 'Year' ? d.label : per === 'Month' && isWholeMonth(d.range)
      ? new Date(`${d.range[0]}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      : rangeText(d.range);
    tip.innerHTML = `
      <strong>${title}${d.current ? ' · so far' : ''}</strong>
      <div><i class="sw ac"></i>Actual <b>${moneyFull(d.actual)}</b></div>
      <div><i class="sw fc"></i>${per === 'Year' && d.current ? 'Full-year forecast' : 'Forecast'} <b>${moneyFull(d.forecast)}</b></div>
      ${d.growth ? `<div class="muted">${times(d.growth)} year over year</div>` : ''}
      ${per !== 'Year' && d.lastYear ? `<div><i class="sw-line"></i>A year earlier <b>${moneyFull(d.lastYear)}</b></div>` : ''}
      ${d.current ? '' : `<div class="muted">${diff >= 0 ? '+' : '−'}${moneyFull(Math.abs(diff))} vs forecast</div>`}`;
    tip.hidden = false;
    wrap.querySelectorAll('.col').forEach((c) => c.classList.toggle('dim', c !== g));
    const r = g.querySelector('.hit').getBoundingClientRect();
    const wr = wrap.getBoundingClientRect();
    // Rects are in zoomed pixels, style.left and offsetWidth are not, so undo the site zoom.
    const scale = wr.width / wrap.offsetWidth || 1;
    const mid = (r.left - wr.left + r.width / 2) / scale;
    const left = Math.min(Math.max(mid - tip.offsetWidth / 2, 0), wrap.offsetWidth - tip.offsetWidth);
    tip.style.left = `${left}px`;
  };
  const hide = () => {
    tip.hidden = true;
    wrap.querySelectorAll('.col').forEach((c) => c.classList.remove('dim'));
  };

  // Listeners sit on the wrapper, so they survive each redraw of the svg.
  wrap.addEventListener('mouseover', (e) => { const g = e.target.closest('.col'); if (g) show(g); });
  wrap.addEventListener('click', (e) => { const g = e.target.closest('.col'); if (g) show(g); else hide(); });
  wrap.addEventListener('mouseleave', hide);

  draw();
  if (resizeObs) resizeObs.disconnect();
  resizeObs = new ResizeObserver(draw);
  resizeObs.observe(wrap);
}

// onDraw is called with the time each time the revenue is drawn again.
export function bindForecasting(root, onDraw = () => {}) {
  const card = root.querySelector('.rev-card');
  clearInterval(timer);
  if (!card) return;
  const body = card.querySelector('.rev-body');
  const draw = () => {
    const snap = snapshot();
    body.innerHTML = bodyHtml(snap);
    bindChart(body, snap);
    onDraw(snap.now);
  };
  draw();
  period.bind(card, draw);

  timer = setInterval(() => {
    if (!card.isConnected) { clearInterval(timer); resizeObs?.disconnect(); return; } // left the page
    if (card.querySelector('.tip').hidden) draw();           // don't redraw under a hover
  }, REFRESH_MS);
}
