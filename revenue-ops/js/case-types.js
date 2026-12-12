// Case types section on the Activity mapping page: the kinds of personal
// injury cases lawyers take on and often need litigation for.

// SAMPLE DATA (made up) — replace with real figures. `openCases` and
// `avgValue` are hypothetical; `litigationRate` is the share of cases that
// end up filed in court, `monthsToFile` the typical time before filing.
const CASE_TYPES = [
  { name: 'Car accidents', desc: 'Collisions between passenger vehicles: rear-end, T-bone, head-on and multi-car crashes.',
    openCases: 412, avgValue: 85000, litigationRate: 18, monthsToFile: 9 },
  { name: 'Truck accidents', desc: 'Crashes with semi-trucks and commercial vehicles, often involving the trucking company and its insurer.',
    openCases: 96, avgValue: 640000, litigationRate: 42, monthsToFile: 12 },
  { name: 'Motorcycle accidents', desc: 'Riders hit by cars or thrown by road hazards; injuries tend to be severe.',
    openCases: 74, avgValue: 210000, litigationRate: 27, monthsToFile: 10 },
  { name: 'Pedestrian and bicycle accidents', desc: 'People on foot or on bikes struck by vehicles in crosswalks, parking lots or bike lanes.',
    openCases: 88, avgValue: 190000, litigationRate: 24, monthsToFile: 10 },
  { name: 'Slip and fall / premises liability', desc: 'Injuries on someone else’s property from wet floors, broken stairs, poor lighting or no security.',
    openCases: 231, avgValue: 60000, litigationRate: 21, monthsToFile: 11 },
  { name: 'Medical malpractice', desc: 'Harm from a doctor, nurse or hospital: misdiagnosis, surgical errors, birth injuries, wrong medication.',
    openCases: 58, avgValue: 480000, litigationRate: 63, monthsToFile: 16 },
  { name: 'Product liability', desc: 'Injuries from defective products such as medical devices, vehicles, appliances or recalled drugs.',
    openCases: 67, avgValue: 350000, litigationRate: 55, monthsToFile: 14 },
  { name: 'Workplace and construction injuries', desc: 'Falls, equipment accidents and site hazards, with claims against third parties beyond workers’ comp.',
    openCases: 102, avgValue: 270000, litigationRate: 38, monthsToFile: 12 },
  { name: 'Wrongful death', desc: 'Claims brought by families when negligence causes a death, from crashes to medical errors.',
    openCases: 39, avgValue: 920000, litigationRate: 58, monthsToFile: 13 },
  { name: 'Dog bites and animal attacks', desc: 'Bites and attacks, usually paid through the owner’s homeowner or renter insurance.',
    openCases: 64, avgValue: 45000, litigationRate: 9, monthsToFile: 6 },
  { name: 'Nursing home abuse and neglect', desc: 'Bedsores, falls, malnutrition or abuse of residents in care facilities.',
    openCases: 31, avgValue: 300000, litigationRate: 49, monthsToFile: 14 },
  { name: 'Rideshare accidents', desc: 'Crashes involving Uber or Lyft drivers, with layered insurance depending on the trip status.',
    openCases: 53, avgValue: 120000, litigationRate: 26, monthsToFile: 10 },
];

const money = (v) => '$' + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1000) + 'k');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function boxHtml(t) {
  return `
    <article class="ind-box case-type">
      <div class="ind-top"><h3>${esc(t.name)}</h3></div>
      <p class="ct-desc">${esc(t.desc)}</p>
      <dl class="ind-stats">
        <div><dt>Open cases</dt><dd>${t.openCases}</dd></div>
        <div><dt>Average case value</dt><dd>${money(t.avgValue)}</dd></div>
        <div><dt>Go to litigation</dt><dd>${t.litigationRate}%</dd></div>
        <div><dt>Typical time to file</dt><dd>${t.monthsToFile} mo</dd></div>
      </dl>
      <div class="ind-meter lit" title="Share of cases that go to litigation">
        <span style="width:${t.litigationRate}%"></span>
      </div>
      <p class="ind-foot">${t.litigationRate}% of cases end up filed in court</p>
    </article>`;
}

export function caseTypesView() {
  const list = [...CASE_TYPES].sort((a, b) => b.litigationRate - a.litigationRate);
  return `
    <section class="card case-card">
      <div class="card-head">
        <div>
          <h2>Case types</h2>
          <p class="sub">Personal injury cases lawyers handle, most likely to need litigation first</p>
        </div>
      </div>
      <div class="ind-grid">${list.map(boxHtml).join('')}</div>
      <p class="note">Sample data. These numbers are hypothetical.</p>
    </section>`;
}
