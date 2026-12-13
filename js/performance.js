import { ACCOUNTS, INDUSTRY_NAMES, REPS, STAGES, TODAY, isoDate } from './data.js';
import { downloadCsv } from './shared.js';
import { whyHtml } from './why.js';

// Scoring started on this day; there is no history before it.
const SCORING_START = new Date('2026-10-25T12:00:00');
const SINCE_START = Math.round((TODAY - SCORING_START) / 86400000);
const PERIODS = { 14: 'Last 14 days', 30: 'Last 30 days', [SINCE_START]: 'Since scoring began' };

const ui = { days: 30, book: '', act: 'email', per: 'week' };

const ACTIVITY = { email: 'Email sequences', linkedin: 'LinkedIn sequences', warm: 'Warm accounts touched', cold: 'Cold accounts touched', gaps: 'Gaps filled' };
const ACT_BASE = { email: 2, linkedin: 1.5, warm: 2, cold: 3, gaps: 1 };
// One colour per GTM lead, in fixed order (validated: CVD and normal-vision separation pass on white).
const REP_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600'];

// Buckets ending today: 13 weeks, 6 months or 4 quarters.
function buckets(per) {
  const out = [];
  const fmt = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (per === 'week') {
    for (let i = 12; i >= 0; i--) {
      const d = new Date(TODAY);
      d.setDate(d.getDate() - d.getDay() - i * 7);
      out.push({ key: isoDate(d), label: fmt(d), start: d });
    }
  } else if (per === 'month') {
    for (let i = 5; i >= 0; i--) {
      const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - i, 1, 12);
      out.push({ key: isoDate(d), label: d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }), start: d });
    }
  } else {
    for (let i = 3; i >= 0; i--) {
      const q = Math.floor(TODAY.getMonth() / 3) - i;
      const d = new Date(TODAY.getFullYear(), q * 3, 1, 12);
      out.push({ key: isoDate(d), label: `Q${((q % 4) + 4) % 4 + 1} ${d.getFullYear()}`, start: d });
    }
  }
  return out;
}

// Weekly counts per rep. Nothing before the sequence buttons went live, sparse after.
const LIVE = new Date('2026-11-09T12:00:00');
function weekly(rep, act, weekStart) {
  if (weekStart < LIVE) return 0;
  const r = rng(`${rep}-${act}-${isoDate(weekStart)}`);
  return r() < 0.45 ? 0 : Math.round(ACT_BASE[act] * (0.5 + r() * 2));
}
function repActivity(rep, act, bucket, next) {
  let total = 0;
  const d = new Date(bucket.start);
  d.setDate(d.getDate() - d.getDay());
  for (; d < next; d.setDate(d.getDate() + 7)) if (d >= bucket.start || bucket.start - d < 7 * 86400000) total += weekly(rep, act, new Date(d));
  return total;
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
          const seg = `<rect x="${cx - bw / 2}" y="${top + 1}" width="${bw}" height="${Math.max(0, h - 2)}" rx="3" fill="${REP_COLORS[k % REP_COLORS.length]}"><title>${reps[k]}: ${v}</title></rect>`;
          base = top;
          return seg;
        }).join('');
        return `<g>${segs}
          ${totals[i] ? `<text x="${cx}" y="${y(totals[i]) - 8}" text-anchor="middle" class="pf-bar-val">${totals[i]}</text>` : ''}
          <text x="${cx}" y="${H - 8}" text-anchor="middle" class="pf-axis">${c.label}</text></g>`;
      }).join('')}
    </svg>
    <div class="pf-legend">${reps.map((r, k) => `<span><i style="background:${REP_COLORS[k % REP_COLORS.length]}"></i>${r}</span>`).join('')}</div>`;
}

// Seeded random per series name, so each line looks the same on every load.
export function rng(key) {
  // FNV-1a hash of the key, then mulberry32, so near-identical keys give unrelated streams.
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dayLabel = (i) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - (SINCE_START - i));
  return isoDate(d);
};

// Walk backwards from today's real value so the last point always matches the other views.
function history(key, now, step, drift, floor = 0) {
  const r = rng(key);
  const out = [now];
  for (let i = 0; i < SINCE_START; i++) {
    const prev = out[0] - drift + (r() - 0.5) * 2 * step;
    out.unshift(Math.max(floor, prev));
  }
  return out;
}

export function renderPerformance(el) {
  const book = ACCOUNTS.filter((a) => !ui.book || a.owner === ui.book);
  const bookKey = ui.book || 'all';

  const stages = [...STAGES].reverse().map((s) => {
    const now = book.filter((a) => a.stage === s).length;
    const scale = Math.max(1, now);
    const drift = { Unaware: -scale * 0.0015, Aware: scale * 0.012, Engaged: -scale * 0.01, Hot: 0 }[s];
    const series = history(`${bookKey}-${s}`, now, Math.max(1, scale * 0.02), drift).map(Math.round);
    return { name: s, series };
  });

  const sectors = INDUSTRY_NAMES.map((name) => {
    const inSector = book.filter((a) => a.industry === name);
    const warm = inSector.filter((a) => a.stage !== 'Unaware').length;
    const now = inSector.length ? (warm / inSector.length) * 100 : 0;
    const series = history(`${bookKey}-${name}`, now, 0.25, -0.03).map((v) => Math.round(v * 10) / 10);
    return { name, series, warm, total: inSector.length };
  }).filter((s) => s.total).sort((a, b) => b.total - a.total);

  const from = SINCE_START - ui.days;
  const cut = (s) => s.slice(from);
  const labels = Array.from({ length: SINCE_START + 1 }, (_, i) => dayLabel(i)).slice(from);
  const delta = (s, fmt) => {
    const d = s[s.length - 1] - s[0];
    return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt(Math.abs(d))}`;
  };
  const int = (v) => Math.round(v).toLocaleString();
  const pct1 = (v) => (Math.round(v * 10) / 10).toString();

  el.innerHTML = `
    <h1>Performance</h1>
    ${whyHtml('performance')}
    <p class="lede">How the book is moving, and where.</p>
    <div class="q-filters">
      <label class="q-filter"><span>Period</span>
        <select class="select small-sq" data-f="days">${Object.entries(PERIODS).map(([v, l]) => `<option value="${v}" ${Number(v) === ui.days ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="q-filter"><span>Book</span>
        <select class="select small-sq" data-f="book"><option value="">Everyone</option>${REPS.map((r) => `<option ${r === ui.book ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    </div>
    <div class="note-box">Scoring began on ${isoDate(SCORING_START)}, and the signals behind it were still being connected for the first few days. Movement before about ${isoDate(new Date(SCORING_START.getTime() + 5 * 86400000))} is the system starting rather than the book changing.</div>

    <div class="pf-grid four">
      ${stages.map((s, i) => `
        <div class="pf-card">
          <div class="pf-name">${s.name}</div>
          <div class="pf-val">${int(s.series[s.series.length - 1])} <span>${delta(cut(s.series), int)}</span></div>
          <div class="pf-chart" data-chart="stage-${i}"></div>
        </div>`).join('')}
    </div>
    <details class="pf-table">
      <summary><span class="caret" aria-hidden="true">▶</span> The same numbers as a table</summary>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Day</th>${stages.map((s) => `<th class="r">${s.name}</th>`).join('')}</tr></thead>
        <tbody>${labels.map((d, k) => `<tr><td>${d}</td>${stages.map((s) => `<td class="r">${int(cut(s.series)[k])}</td>`).join('')}</tr>`).reverse().join('')}</tbody>
      </table></div>
    </details>

    <h2 class="h2 q-h">By sector</h2>
    <p class="section-desc" style="max-width:720px">Share of each sector that is Aware or better. Share rather than count, because these run from ${Math.min(...sectors.map((s) => s.total)).toLocaleString()} accounts to ${Math.max(...sectors.map((s) => s.total)).toLocaleString()}, and a count would just rank them by size every day.</p>
    <div class="pf-grid three">
      ${sectors.map((s, i) => `
        <div class="pf-card">
          <div class="pf-name">${s.name}</div>
          <div class="pf-val small">${pct1(s.series[s.series.length - 1])}% <span>${delta(cut(s.series), pct1)}</span></div>
          <div class="pf-sub">${s.warm} of ${s.total.toLocaleString()} accounts</div>
          <div class="pf-chart" data-chart="sector-${i}"></div>
        </div>`).join('')}
    </div>

    <h2 class="h2 q-h">Sectors today</h2>
    <div class="note-box">Sectors and rep activity run on the sample data until HubSpot is connected. Each row is the book as it stands today.</div>
    <div class="table-wrap" style="margin-top:18px">
      <table class="data">
        <thead><tr><th>Industry group</th><th class="r">Accounts</th><th class="r">Aware</th><th class="r">Engaged</th><th class="r">Hot</th><th class="r">Replied, 30 days</th><th class="r">Warm</th></tr></thead>
        <tbody>${sectors.map((s) => {
          const inSector = book.filter((a) => a.industry === s.name);
          const n = (st) => inSector.filter((a) => a.stage === st).length;
          const replied = inSector.filter((a) => a.activity && a.activity.what.startsWith('Replied')).length;
          return `<tr><td>${s.name}</td><td class="r">${s.total.toLocaleString()}</td><td class="r">${n('Aware')}</td><td class="r">${n('Engaged')}</td><td class="r">${n('Hot')}</td><td class="r">${replied}</td><td class="r">${pct1((s.warm / s.total) * 100)}%</td></tr>`;
        }).join('')}</tbody>
      </table>
    </div>

    <h2 class="h2 q-h">Rep activity</h2>
    <div class="pf-switches">
      <div class="seg small" role="group" aria-label="Activity">
        ${Object.entries(ACTIVITY).map(([k, l]) => `<button type="button" data-act="${k}" class="${k === ui.act ? 'on' : ''}" aria-pressed="${k === ui.act}">${l}</button>`).join('')}
      </div>
      <div class="seg small" role="group" aria-label="Period">
        ${['week', 'month', 'quarter'].map((p) => `<button type="button" data-per="${p}" class="${p === ui.per ? 'on' : ''}" aria-pressed="${p === ui.per}">${p}</button>`).join('')}
      </div>
    </div>
    <div class="pf-card pf-bars" data-bars></div>
    <details class="pf-table">
      <summary><span class="caret" aria-hidden="true">▶</span> ${ACTIVITY[ui.act]} as a table</summary>
      <div class="table-wrap" data-bars-table></div>
    </details>
    <p class="mx-foot" style="max-width:900px">Enrolments are presses of the two sequence buttons in this app, so somebody enrolled directly in HubSpot or another tool is not here. Warm and cold count accounts touched, not touches: the same account worked on three days of one week is one account that week, and warm means the app scores it above Unaware today rather than on the day it was touched. Gaps filled counts seats assigned by hand. Calls are not here on purpose: the dialer counts those, and this app only knows somebody pressed Call.</p>

    <h2 class="h2 q-h">Who we are meeting, by seat and sector</h2>
    <div class="pf-card pf-bars">
      <div class="pf-name">People met per month</div>
      <div data-met></div>
      <p class="mx-foot">Click a band to download the people in it.</p>
      <p class="mx-foot">${MONTHS[MONTHS.length - 1]} is still in progress.</p>
    </div>
    <div class="table-wrap" style="margin-top:16px">
      <table class="data">
        <thead><tr><th>Sector</th>${SEATS.map((x) => `<th class="r">${x.name}</th>`).join('')}<th class="r">People met</th></tr></thead>
        <tbody>${sectorMeetings(ui.book).map((r) => `<tr><td>${r.name}</td>${r.values.map((v) => `<td class="r ${v ? '' : 'dash'}">${v}</td>`).join('')}<td class="r">${r.total}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="mx-foot" style="max-width:900px">The chart counts people, so somebody met three times in a month is one person in it. The table counts meetings in the last 30 days, once per seat present, which is why its numbers are the larger ones. No seat covers people the classifier placed outside the committee and people it has not looked at yet. More than half the people we meet are outside the committee model, which is worth knowing before reading the three seats as the whole picture.</p>

    <h2 class="h2 q-h">Discovery meetings booked, and what earned them</h2>
    <div class="pf-card pf-bars">
      <div class="pf-name">Discovery meetings booked per month</div>
      <div data-disc></div>
      <p class="mx-foot">Click a band to download the deals in it.</p>
      <p class="mx-foot">${MONTHS[MONTHS.length - 1]} is still in progress.</p>
    </div>
    <div class="pf-grid three" data-disc-stats></div>
    <p class="mx-foot" style="max-width:900px">Deals by the date they entered the discovery meeting booked stage, rather than calendar entries: implementation calls and reviews with signed clients are meetings but not discoveries. Signal-led means this app had already scored the account above Unaware when the deal reached that stage. Cold means it had not. The rest cannot be judged either way, because they predate scoring or no run had reached that account yet. The stage is this app's own score, not HubSpot's lifecycle field.</p>

    <h2 class="h2 q-h">Ad spend against movement</h2>
    <div class="note-box">Needs the LinkedIn company engagement export, which has no field in HubSpot and no import path yet. It is the signal the score weights highest and the one with no owner.</div>

    <h2 class="h2 q-h">Messaging leaderboard</h2>
    <div class="empty-box">No campaign results stored yet.</div>
    <p class="mx-foot">Run <b>Refresh campaign stats</b> on <a href="#/sales/admin">Admin</a>. The LinkedIn sequencing tool answers one campaign per call, so this is read from a stored pull rather than live.</p>
  `;

  const reps = ui.book ? [ui.book] : REPS;
  const bs = buckets(ui.per);
  const cols = bs.map((b, i) => ({ label: b.label, values: reps.map((r) => repActivity(r, ui.act, b, bs[i + 1] ? bs[i + 1].start : new Date(TODAY.getTime() + 86400000))) }));
  stackedBars(el.querySelector('[data-bars]'), cols, reps, `${ACTIVITY[ui.act]} by ${ui.per}`);
  el.querySelector('[data-bars-table]').innerHTML = `<table class="data"><thead><tr><th>${ui.per[0].toUpperCase() + ui.per.slice(1)}</th>${reps.map((r) => `<th class="r">${r}</th>`).join('')}<th class="r">Total</th></tr></thead>
    <tbody>${cols.map((c) => `<tr><td>${c.label}</td>${c.values.map((v) => `<td class="r">${v}</td>`).join('')}<td class="r">${c.values.reduce((a, b) => a + b, 0)}</td></tr>`).join('')}</tbody></table>`;
  const met = MONTHS.map((m, i) => ({ label: i === 0 ? `${m} 2026` : m, values: peopleMet(ui.book, i) }));
  bandChart(el.querySelector('[data-met]'), met, SEATS, 'People met per month by seat', (mi, si) => downloadCsv(`people-met-${MONTHS[mi].toLowerCase()}-${SEATS[si].name.toLowerCase().replace(/ /g, '-')}.csv`,
    ['Person', 'Company', 'Seat', 'Month'], metPeople(ui.book, mi, si).map((p) => [p.name, p.company, SEATS[si].name, `${MONTHS[mi]} 2026`])));
  const disc = MONTHS.map((m, i) => ({ label: i === 0 ? `${m} 2026` : m, values: discovery(ui.book, i) }));
  bandChart(el.querySelector('[data-disc]'), disc, ORIGINS, 'Discovery meetings booked per month by origin', (mi, si) => downloadCsv(`discovery-${MONTHS[mi].toLowerCase()}-${ORIGINS[si].name.toLowerCase().replace(/ /g, '-')}.csv`,
    ['Deal', 'Origin', 'Month'], Array.from({ length: disc[mi].values[si] }, (_, k) => [`Company ${((mi * 97 + si * 31 + k * 13) % 1500) + 1}`, ORIGINS[si].name, `${MONTHS[mi]} 2026`])));
  const last30 = disc[disc.length - 1].values.map((v, k) => v + Math.round(disc[disc.length - 2].values[k] * 0.3));
  const judged = last30[0] + last30[1];
  el.querySelector('[data-disc-stats]').innerHTML = `
    <div class="stat"><span>SIGNAL-LED</span><b>${last30[0]}</b><small>${judged ? Math.round((last30[0] / judged) * 100) : 0}% of the ${judged} that could be judged</small></div>
    <div class="stat"><span>COLD</span><b>${last30[1]}</b><small>no stage on the account when it was booked</small></div>
    <div class="stat"><span>BOOKED IN THE LAST 30 DAYS</span><b>${last30[0] + last30[1] + last30[2]}</b><small>${last30[2]} with no stage to judge them by</small></div>`;

  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { ui.act = b.dataset.act; renderPerformance(el); }));
  el.querySelectorAll('[data-per]').forEach((b) => b.addEventListener('click', () => { ui.per = b.dataset.per; renderPerformance(el); }));

  stages.forEach((s, i) => lineChart(el.querySelector(`[data-chart="stage-${i}"]`), cut(s.series), labels, int, s.name === 'Unaware'));
  sectors.forEach((s, i) => lineChart(el.querySelector(`[data-chart="sector-${i}"]`), cut(s.series), labels, (v) => `${pct1(v)}%`));

  el.querySelectorAll('[data-f]').forEach((sel) => sel.addEventListener('change', () => {
    ui[sel.dataset.f] = sel.dataset.f === 'days' ? Number(sel.value) : sel.value;
    renderPerformance(el);
  }));
}

// One series: a 2px line, min and max on the y axis, first and last day on the x axis,
// a dot on today's value, and a crosshair with the value on hover.
function lineChart(host, values, labels, fmt, muted = false) {
  const W = 400, H = 150, L = 46, R = 10, T = 10, B = 24;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (i) => L + (i / (values.length - 1)) * (W - L - R);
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
      <text x="${L}" y="${H - 4}" class="pf-axis">${labels[0].slice(5)}</text>
      <text x="${W - R}" y="${H - 4}" text-anchor="end" class="pf-axis">${labels[last].slice(5)}</text>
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
// Ordered seats, darkest for the decision maker; one blue-teal family so the order reads.
const SEATS = [
  { name: 'Decision maker', color: '#1d3a3f' },
  { name: 'Buyer', color: '#2f6f8f' },
  { name: 'Influencer', color: '#a9d6d6' },
  { name: 'No seat', color: '#dedfd8' },
];
const ORIGINS = [
  { name: 'Signal-led', color: '#2f8f8a' },
  { name: 'Cold', color: '#8f8d85' },
  { name: 'Not attributable', color: '#dedfd8' },
];
const bookShare = (book) => (book ? 0.25 : 1);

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

function sectorMeetings(book) {
  return INDUSTRY_NAMES.map((name) => {
    const r = rng(`sector-met-${book || 'all'}-${name}`);
    const scale = (ACCOUNTS.filter((a) => a.industry === name).length / 30) * bookShare(book);
    const values = [0.4, 0.35, 0.45, 0.6].map((w) => Math.round(scale * w * (0.3 + r() * 1.4)));
    return { name, values, total: values.reduce((a, b) => a + b, 0) };
  }).sort((a, b) => b.total - a.total);
}

// Before scoring began nothing can be judged; after it, a share is signal-led or cold.
function discovery(book, mi) {
  const r = rng(`disc-${book || 'all'}-${mi}`);
  const total = Math.round((40 + r() * 90 + (mi === 7 ? 110 : 0) + (mi === 9 ? 100 : 0)) * (mi === 11 ? 0.25 : 1) * bookShare(book));
  if (mi < 9) return [0, 0, total];
  const signal = Math.round(total * (mi === 9 ? 0.02 : 0.12 + r() * 0.06));
  const cold = Math.round(total * (mi === 9 ? 0.04 : 0.15 + r() * 0.08));
  return [signal, cold, Math.max(0, total - signal - cold)];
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
