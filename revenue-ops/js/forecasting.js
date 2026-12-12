// Forecasting & client management page: monthly revenue for the year so far,
// drawn over a lighter forecast series. The chart follows the clock:
// finished months show their full actual, the current month fills in as
// it goes, later months show forecast only. It refreshes every minute.

// SAMPLE DATA (made up, hypothetical) — replace with real figures (USD).
// `full` is the fake full-month actual; the current month shows the share
// of it earned so far. Revenue grows 10x from January to November and
// totals about $10M by Dec 10, 2026.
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

// Revenue for the same month a year earlier (drawn as the red line).
const LAST_YEAR = [95000, 100000, 108000, 112000, 118000, 125000, 130000, 138000, 145000, 152000, 160000, 170000];

// Headline revenue to date, as annual recurring revenue.
const ARR = 10000000;

const REFRESH_MS = 60 * 1000;
let timer = null;

// What the chart shows at a given moment.
function snapshot(now = new Date()) {
  const year = now.getFullYear();
  const current = now.getMonth();
  const start = new Date(year, current, 1);
  const end = new Date(year, current + 1, 1);
  const elapsed = (now - start) / (end - start); // share of this month gone by
  const months = MONTHS.map((d, i) => ({
    m: d.m,
    forecast: d.forecast,
    lastYear: LAST_YEAR[i],
    actual: i < current ? d.full : i === current ? Math.round(d.full * elapsed) : null,
  }));
  return { year, current, months, now };
}

const money = (v) => v === 0 ? '$0' : '$' + (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'k');
const moneyFull = (v) => '$' + v.toLocaleString('en-US');

function niceMax(v) {
  const mag = 10 ** Math.floor(Math.log10(v));
  const nice = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((n) => n * mag >= v);
  return nice * mag;
}

// Drawn at the pixel width it is shown at, so text stays readable at
// every window size; redrawn whenever that width changes.
function chartSvg({ year, current, months }, W = 760) {
  const H = W < 480 ? 220 : W < 700 ? 260 : 300;
  const padL = 50, padR = 4, padT = 12, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = niceMax(Math.max(...months.map((d) => Math.max(d.actual ?? 0, d.forecast))));
  const y = (v) => padT + plotH - (v / max) * plotH;
  const slot = plotW / months.length;
  const fW = Math.min(44, slot * 0.72);  // forecast bar (lighter, wider)
  const aW = fW * 0.55;                   // actual bar (solid, inside it)
  const ticks = (H < 260 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((t) => t * max);
  const short = slot < 30;                // too tight for "Jan": use "J"

  // Bar with 4px rounded top, square at the baseline.
  const bar = (x, w, v, cls) => {
    const top = y(v), base = y(0), r = Math.min(4, (base - top) / 2, w / 2);
    if (base - top <= 0) return '';
    return `<path class="${cls}" d="M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z"/>`;
  };

  return `
  <svg class="rev-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue by month for ${year}, actual against forecast">
    ${ticks.map((t) => `
      <line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/>
      <text class="axis" x="${padL - 8}" y="${y(t) + 4}" text-anchor="end">${money(t)}</text>`).join('')}
    ${months.map((d, i) => {
      const cx = padL + slot * i + slot / 2;
      return `
      <g class="col${i > current ? ' future' : ''}${i === current ? ' current' : ''}" data-i="${i}">
        <rect class="hit" x="${cx - slot / 2}" y="${padT}" width="${slot}" height="${plotH}"/>
        ${bar(cx - fW / 2, fW, d.forecast, 'fc')}
        ${d.actual != null ? bar(cx - aW / 2, aW, d.actual, 'ac') : ''}
        <text class="axis${i === current ? ' now' : ''}" x="${cx}" y="${H - 8}" text-anchor="middle">${short ? d.m[0] : d.m}</text>
      </g>`;
    }).join('')}
    <g class="ly" aria-hidden="true">
      <path class="ly-line" d="${months.map((d, i) => `${i ? 'L' : 'M'}${padL + slot * i + slot / 2},${y(d.lastYear)}`).join(' ')}"/>
      ${months.map((d, i) => `<circle class="ly-dot" cx="${padL + slot * i + slot / 2}" cy="${y(d.lastYear)}" r="${slot < 30 ? 3.5 : 4.5}"/>`).join('')}
    </g>
  </svg>`;
}

function cardInner(snap) {
  const { year, current, months, now } = snap;
  const closed = months.slice(0, current);
  const closedActual = closed.reduce((s, d) => s + d.actual, 0);
  const closedForecast = closed.reduce((s, d) => s + d.forecast, 0);
  const fullYear = months.reduce((s, d) => s + d.forecast, 0);
  const vs = closed.length ? (closedActual / closedForecast - 1) * 100 : null;
  // Growth: last full month against January.
  const last = closed[closed.length - 1];
  const growth = closed.length > 1 ? last.actual / months[0].actual : null;
  const updated = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return `
      <div class="card-head">
        <div>
          <h2>Revenue by month, ${year}</h2>
          <p class="sub">Actual revenue to date against forecast</p>
          <p class="hypo">* These numbers are hypothetical.</p>
        </div>
        <div class="legend">
          <span><i class="sw ac"></i>Actual</span>
          <span><i class="sw fc"></i>Forecast</span>
          <span><i class="sw-line"></i>A year ago</span>
        </div>
      </div>

      <div class="kpis">
        <div><span class="k-label">Revenue to date</span><span class="k-val">${money(ARR).replace('.00M', 'M')} <small class="k-unit">ARR</small></span></div>
        <div><span class="k-label">Monthly revenue growth <small>${growth == null ? '' : `(Jan → ${last.m})`}</small></span>
          <span class="k-val">${growth == null ? '—' : `${growth.toFixed(1)}×`}</span></div>
        <div><span class="k-label">Full-year forecast</span><span class="k-val">${money(fullYear)}</span></div>
        <div><span class="k-label">YTD vs forecast <small>(closed months)</small></span>
          <span class="k-val">${vs == null ? '—' : `${vs >= 0 ? '+' : '−'}${Math.abs(vs).toFixed(1)}%`}</span></div>
      </div>

      <div class="chart-wrap">
        ${chartSvg(snap)}
        <div class="tip" hidden></div>
      </div>
      <p class="note">Sample data. ${months[current].m} is month to date · updated ${updated}</p>`;
}

export function forecastingView() {
  return `<section class="card rev-card">${cardInner(snapshot())}</section>`;
}

let resizeObs = null;

function bindChart(card, snap) {
  const { year, current, months } = snap;
  const wrap = card.querySelector('.chart-wrap');
  const tip = wrap.querySelector('.tip');
  let drawnWidth = 0;

  const draw = () => {
    const w = Math.floor(wrap.clientWidth);
    if (!w || w === drawnWidth) return;
    drawnWidth = w;
    tip.hidden = true;
    wrap.querySelector('svg').outerHTML = chartSvg(snap, w);
  };

  const show = (g) => {
    const i = Number(g.dataset.i);
    const d = months[i];
    const diff = i < current ? d.actual - d.forecast : null;
    tip.innerHTML = `
      <strong>${d.m} ${year}${i === current ? ' · month to date' : ''}</strong>
      ${d.actual == null ? '' : `<div><i class="sw ac"></i>Actual <b>${moneyFull(d.actual)}</b></div>`}
      <div><i class="sw fc"></i>Forecast <b>${moneyFull(d.forecast)}</b></div>
      <div><i class="sw-line"></i>${d.m} ${year - 1} <b>${moneyFull(d.lastYear)}</b></div>
      ${diff != null ? `<div class="muted">${diff >= 0 ? '+' : '−'}${moneyFull(Math.abs(diff))} vs forecast</div>` : ''}`;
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

export function bindForecasting(root) {
  const card = root.querySelector('.rev-card');
  clearInterval(timer);
  if (!card) return;
  bindChart(card, snapshot());

  timer = setInterval(() => {
    if (!card.isConnected) { clearInterval(timer); resizeObs?.disconnect(); return; } // left the page
    if (!card.querySelector('.tip').hidden) return;          // don't redraw under a hover
    const snap = snapshot();
    card.innerHTML = cardInner(snap);
    bindChart(card, snap);
  }, REFRESH_MS);
}
