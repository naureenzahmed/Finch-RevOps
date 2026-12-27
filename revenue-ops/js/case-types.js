// Case types section on the Activity mapping page: the kinds of personal
// injury cases lawyers take on.

// SAMPLE DATA (made up): replace with real figures. `types` are the case types in the Cases spreadsheet that
// belong here, and the open cases and their value are counted from it. `monthsToSettle` is the typical time
// to a settlement.
import { RECORDS, SETTLED_STAGES } from './cases-data.js';
import { titleCase } from '../../js/titleCase.js';

const CASE_TYPES = [
  { name: 'Car accidents', types: ['Auto accident', 'UM claim', 'UIM claim', 'PIP claim', 'No-fault benefits'], desc: 'Collisions between passenger vehicles: rear-end, T-bone, head-on, and multi-car crashes.',
    monthsToSettle: 9 },
  { name: 'Truck accidents', types: ['Small commercial vehicle', 'Delivery van', 'Tractor-trailer'], desc: 'Crashes with semi-trucks and commercial vehicles, often involving the trucking company and its insurer.',
    monthsToSettle: 12 },
  { name: 'Motorcycle accidents', types: ['Motorcycle accident'], desc: 'Riders hit by cars or thrown by road hazards, with injuries that tend to be severe.',
    monthsToSettle: 10 },
  { name: 'Pedestrian and bicycle accidents', types: ['Pedestrian accident', 'Bicycle accident'], desc: 'People on foot or on bikes struck by vehicles in crosswalks, parking lots, or bike lanes.',
    monthsToSettle: 10 },
  { name: 'Slip and fall / premises liability', types: ['Slip and fall', 'Trip and fall', 'Negligent security', 'Pool accident', 'Premises security'], desc: 'Injuries on someone else’s property from wet floors, broken stairs, poor lighting, or no security.',
    monthsToSettle: 11 },
  { name: 'Medical malpractice', types: ['Birth injury', 'Surgical error', 'Misdiagnosis'], desc: 'Harm from a doctor, nurse, or hospital, such as misdiagnosis, surgical errors, birth injuries, or the wrong medication.',
    monthsToSettle: 16 },
  { name: 'Product liability', types: ['Defective product', 'Auto defect', 'Medical device'], desc: 'Injuries from defective products such as medical devices, vehicles, appliances, or recalled drugs.',
    monthsToSettle: 14 },
  { name: 'Workplace and construction injuries', types: ['Workplace injury', 'Occupational illness'], desc: 'Falls, equipment accidents, and site hazards, with claims against third parties beyond workers’ comp.',
    monthsToSettle: 12 },
  { name: 'Wrongful death', types: ['Death case'], desc: 'Claims brought by families when negligence causes a death, from crashes to medical errors.',
    monthsToSettle: 13 },
  { name: 'Dog bites and animal attacks', types: ['Dog bite'], desc: 'Bites and attacks, usually paid through the owner’s homeowner or renter insurance.',
    monthsToSettle: 6 },
  { name: 'Nursing home abuse and neglect', types: ['Bedsores and neglect', 'Falls in care', 'Abuse by staff'], desc: 'Bedsores, falls, malnutrition, or abuse of residents in care facilities.',
    monthsToSettle: 14 },
  { name: 'Rideshare accidents', types: ['Rideshare accident'], desc: 'Crashes involving Uber or Lyft drivers, with layered insurance depending on the trip status.',
    monthsToSettle: 10 },
];

const OPEN = RECORDS.filter((c) => !SETTLED_STAGES.includes(c.stage));
const worth = (list) => list.reduce((s, c) => s + c.value, 0);
for (const t of CASE_TYPES) {
  const list = OPEN.filter((c) => t.types.includes(c.caseType));
  t.openCases = list.length;
  t.avgValue = list.length ? worth(list) / list.length : 0;
}
const OTHER = OPEN.length - CASE_TYPES.reduce((s, t) => s + t.openCases, 0);

// MARKET ESTIMATES for the whole US in a year. `count` is a real published number (what it counts is in
// `of`, where it is from in `source` and `url`). `claims` is the share that turns into an injury claim:
// where it is 1 the source already counts claims, payments or lawsuits. The other shares are OUR
// ASSUMPTIONS, not published figures. Change them here as better ones turn up.
const NHTSA = 'https://crashstats.nhtsa.dot.gov/Api/Public/ViewPublication/';
const MARKET = {
  'Car accidents': { count: 1947298, of: 'people hurt in cars and light trucks', claims: 0.6, source: 'NHTSA, 2023', url: `${NHTSA}813723` },
  'Truck accidents': { count: 153452, of: 'people hurt in large truck crashes', claims: 0.6, source: 'NHTSA, 2023', url: `${NHTSA}813717` },
  'Motorcycle accidents': { count: 82564, of: 'motorcyclists hurt', claims: 0.6, source: 'NHTSA, 2023', url: `${NHTSA}813738` },
  'Pedestrian and bicycle accidents': { count: 68244 + 49989, of: 'people hurt on foot or on bikes', claims: 0.6, source: 'NHTSA, 2023', url: `${NHTSA}813738` },
  // 8 million emergency room visits for falls a year (National Floor Safety Institute), 20.8% of them away
  // from home (a CDC study of people 65 and over, the closest figure there is).
  'Slip and fall / premises liability': { count: 8000000 * 0.208, of: 'emergency room visits for falls away from home', claims: 0.1, source: 'National Floor Safety Institute (2014) and a CDC study (2015)', url: 'https://www.cleanlink.com/hs/article/Develop-A-Slip-And-Fall-Safety-Strategy--17738' },
  'Medical malpractice': { count: 11451, of: 'malpractice claims paid', claims: 1, source: 'National Practitioner Data Bank, 2024, as reported by Munley Law', url: 'https://munley.com/medical-malpractice-lawyers/statistics/' },
  'Product liability': { count: 44363, of: 'injury lawsuits filed in federal court', claims: 1, source: 'US Courts, year to September 2025', url: 'https://www.uscourts.gov/sites/default/files/document/jb_c2a_0930.2025.pdf' },
  'Workplace and construction injuries': { count: 842500, of: 'work injuries and illnesses with days off', claims: 0.05, source: 'Bureau of Labor Statistics, 2025', url: 'https://www.bls.gov/news.release/osh.htm' },
  // 197,446 preventable deaths, less 75,761 from poisoning (mostly overdoses).
  'Wrongful death': { count: 197446 - 75761, of: 'preventable deaths, leaving out poisoning', claims: 0.2, source: 'National Safety Council, 2024', url: 'https://injuryfacts.nsc.org/all-injuries/historical-preventable-fatality-trends/deaths-by-cause/' },
  'Dog bites and animal attacks': { count: 22658, of: 'insurance claims', claims: 1, source: 'Insurance Information Institute, 2024', url: 'https://www.iii.org/press-release/triple-i-state-farm-us-dog-related-injury-claim-payouts-hit-157-billion-in-2024-041625' },
  'Nursing home abuse and neglect': { count: 205322, of: 'long-term care complaints', claims: 0.05, source: 'Long-Term Care Ombudsman Program, 2024', url: 'https://theconsumervoice.org/wp-content/uploads/2025/04/Ombudsman-Fact-Sheet.pdf' },
  // Rideshare is left out: Uber and Lyft don't publish how many people are hurt, and no agency counts them.
};

const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1000) + 'k');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const total = (t) => t.openCases * t.avgValue;
const ALL = worth(OPEN);

// The gap: each type's share of our cases next to its share of the market, over the types with a market figure.
const claimsOf = (t) => MARKET[t.name].count * MARKET[t.name].claims;
const COMPARED = CASE_TYPES.filter((t) => MARKET[t.name]);
const OUR_CASES = COMPARED.reduce((s, t) => s + t.openCases, 0);
const MARKET_CLAIMS = COMPARED.reduce((s, t) => s + claimsOf(t), 0);
const gapOf = (t) => {
  const ours = (t.openCases / OUR_CASES) * 100;
  const market = (claimsOf(t) / MARKET_CLAIMS) * 100;
  return { ours, market, points: ours - market, per10k: (t.openCases / claimsOf(t)) * 10000 };
};

// Every bar is drawn against the longest one, so they can be compared between boxes.
const WIDEST = Math.max(...COMPARED.flatMap((t) => [gapOf(t).ours, gapOf(t).market]));

const about = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${Math.round(v / 1000)}k` : Math.round(v).toLocaleString('en-US'));
const pct = (v) => `${v.toFixed(v < 10 ? 1 : 0)}%`;
const points = (v) => `${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)} points`;

function marketHtml(t) {
  const m = MARKET[t.name];
  if (!m) return `
      <div class="ct-market">
        <h4>Compared with the Market</h4>
        <p class="ct-from">There is no market estimate for this one. Uber and Lyft don’t publish how many people are hurt, and no public agency counts them.</p>
      </div>`;
  const g = gapOf(t);
  const under = g.points < 0;
  const bar = (label, v, cls) => `<div class="ct-bar"><span>${label}</span><i aria-hidden="true"><i class="${cls}" style="width:${(v / WIDEST) * 100}%"></i></i><b>${pct(v)}</b></div>`;
  return `
      <div class="ct-market">
        <div class="ct-market-head"><h4>Compared with the Market</h4><span class="ct-tag${under ? ' under' : ''}">${points(g.points)} ${under ? 'below' : 'above'} market</span></div>
        ${bar('Share of our cases', g.ours, 'ours')}
        ${bar('Share of the market', g.market, 'mkt')}
        <dl class="ind-stats">
          <div><dt>Market estimate</dt><dd>${about(claimsOf(t))} claims a year</dd></div>
          <div><dt>Our cases per 10,000 market claims</dt><dd>${g.per10k.toFixed(1)}</dd></div>
        </dl>
        <p class="ct-from">${about(m.count)} ${esc(m.of)}${m.claims < 1 ? `, with about ${Math.round(m.claims * 100)}% assumed to bring a claim` : ''}. <a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.source)}</a></p>
      </div>`;
}

// Where we are above the market, where we are below it, and the type we are the most below it in.
function summaryHtml() {
  const list = COMPARED.map((t) => ({ t, ...gapOf(t) })).sort((a, b) => b.points - a.points);
  const above = list.filter((g) => g.points >= 0);
  const below = list.filter((g) => g.points < 0).reverse(); // furthest below first
  const low = below[0];
  const box = (title, rows, cls) => `
      <div class="ct-box">
        <h3>${titleCase(title)} <span class="ct-n">${rows.length} of ${list.length} case types</span></h3>
        <ul>${rows.map((g) => `<li><span>${esc(g.t.name)}</span><b class="${cls}">${g.points < 0 ? '−' : '+'}${points(g.points)}</b></li>`).join('') || '<li>None</li>'}</ul>
      </div>`;
  return `
    <div class="ct-sum" role="group" aria-label="Summary of how we compare with the market">
      ${box('Above the market', above, 'up')}
      ${box('Below the market', below, 'down')}
      ${low ? `<div class="ct-box ct-most">
        <h3>Most Below the Market</h3>
        <p class="ct-name">${esc(low.t.name)}</p>
        <p class="ct-gap">${points(low.points)} below</p>
        <p>They are ${pct(low.market)} of the market but only ${pct(low.ours)} of our cases, so this is our biggest gap.</p>
      </div>` : ''}
    </div>
    <p class="ct-from ct-how">Points are the difference between each type’s share of our cases and its share of the market. Rideshare accidents are left out because there is no market estimate for them.</p>`;
}

function boxHtml(t) {
  const share = Math.round((total(t) / ALL) * 100);
  return `
    <article class="ind-box case-type">
      <div class="ind-top"><h3>${titleCase(esc(t.name))}</h3></div>
      <p class="ct-desc">${esc(t.desc)}</p>
      <dl class="ind-stats">
        <div><dt>Open cases</dt><dd>${t.openCases.toLocaleString('en-US')}</dd></div>
        <div><dt>Average case value</dt><dd>${money(t.avgValue)}</dd></div>
        <div><dt>Total case value</dt><dd>${money(total(t))}</dd></div>
        <div><dt>Typical time to settle</dt><dd>${t.monthsToSettle} mo</dd></div>
      </dl>
      <div class="ind-meter" title="Share of the value of all open cases">
        <span style="width:${share}%"></span>
      </div>
      <p class="ind-foot">${share}% of the value of all open cases</p>
      ${marketHtml(t)}
    </article>`;
}

export function caseTypesView() {
  const list = [...CASE_TYPES].sort((a, b) => total(b) - total(a));
  return `
    <section class="card case-card">
      <div class="card-head">
        <div>
          <h2>Case Types</h2>
          <p class="sub">Our personal injury cases compared to what is happening in the US market, with the highest total value first</p>
        </div>
      </div>
      ${summaryHtml()}
      <div class="ind-grid">${list.map(boxHtml).join('')}</div>
      <p class="note">Our case numbers are sample data and are hypothetical. They are the open cases in the spreadsheet at the bottom of the page, less ${OTHER.toLocaleString('en-US')} of other kinds, such as mass torts and abuse. The market estimates are based on published US numbers, which are linked in each box. The share of people who bring a claim is our own assumption, so please use the gaps as a guide and not as exact numbers. Some of the counts overlap, such as people in cars that were hit by trucks.</p>
    </section>`;
}
