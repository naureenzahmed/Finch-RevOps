// SAMPLE DATA: made-up personal injury cases for the pivot table and the
// cases spreadsheet on Activity mapping. Each case carries the ways PI firms
// sort their files: practice group and case type, injury type and injury,
// damages claimed, the negligence elements (duty, breach, causation,
// damages), liability basis, value / severity tier,
// liability clarity, insurance coverage, stage, who handles it, department,
// theory of liability, defendant type, procedural structure, claim type and
// court, statute of limitations deadline, plus case team lead, marketing source, medical specials, settlement,
// fee, marketing cost, timings and client communication. Cases are opened over the last two years, counted back from today,
// and come out the same on every load that day. Replace with real cases.

import { GTM_LEADS, TEAM } from '../../js/team.js';
import { casesOpened } from './forecasting.js';
import { PRICING } from './assumptions.js';

const rnd = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (rand, items, weights) => {
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
};

// ---------- Categories ----------

const TIERS = ['Tier 1 · Soft tissue', 'Tier 2 · Objective injury', 'Tier 3 · Surgical', 'Tier 4 · Catastrophic / death'];
const CLARITY = ['Clear liability', 'Disputed liability'];
const COVERAGE = ['Policy limits case', 'Adequate coverage', 'Coverage issues', 'UM/UIM'];
const STEPS = ['Intake / sign-up', 'Investigation', 'Property damage', 'Treating', 'Records & bills', 'Demand', 'Negotiation', 'Settlement', 'Liens & disbursement', 'Closed']; // every case stays in pre-litigation
// How long files tend to sit in each step (Treating is the longest).
const STEP_TIME = [3, 5, 4, 18, 8, 6, 10, 5, 6, 35];
const ROLES = ['Intake specialist', 'Case manager', 'Records specialist', 'Demand writer', 'Negotiator', 'Lien resolution specialist', 'Supervising attorney'];
const ROLE_BY_STEP = {
  'Intake / sign-up': 'Intake specialist', Investigation: 'Case manager', 'Property damage': 'Case manager', Treating: 'Case manager',
  'Records & bills': 'Records specialist', Demand: 'Demand writer', Negotiation: 'Negotiator', Settlement: 'Supervising attorney',
  'Liens & disbursement': 'Lien resolution specialist', Closed: 'Case manager',
};
const DEPARTMENTS = ['Pre-litigation', 'Specialized team'];
const THEORIES = ['Negligence', 'Gross negligence / recklessness', 'Strict liability', 'Intentional tort'];
const DEFENDANTS = ['Individual', 'Business / insurer', 'Professional', 'Manufacturer', 'Government entity'];
const PROCEDURES = ['Single event', 'Mass tort', 'Class action'];
const CLAIMS = ['Personal injury', 'Wrongful death', 'Survival action'];
const COURTS = ['State court', 'Federal court', "Workers' comp board"];
const STATES = ['California', 'Texas', 'Florida', 'New York', 'Illinois', 'Georgia', 'Washington', 'Colorado'];
const STATE_W = [30, 24, 18, 17, 12, 10, 8, 7];
const NO_FAULT_STATES = ['Florida', 'New York'];

// ---------- Statute of limitations (simplified sample rules) ----------
// Real deadlines have exceptions (minors, discovery rule, tolling, notice
// requirements) and must be checked by an attorney.
const PI_YEARS = { California: 2, Texas: 2, Florida: 2, 'New York': 3, Illinois: 2, Georgia: 2, Washington: 3, Colorado: 2 };
const DEATH_YEARS = { California: 2, Texas: 2, Florida: 2, 'New York': 2, Illinois: 2, Georgia: 2, Washington: 3, Colorado: 2 };
const MEDMAL_YEARS = { California: 1, Texas: 2, Florida: 2, 'New York': 2.5, Illinois: 2, Georgia: 2, Washington: 3, Colorado: 2 };
const WC_YEARS = { California: 1, Texas: 1, Florida: 2, 'New York': 2, Illinois: 3, Georgia: 1, Washington: 1, Colorado: 2 };
const PIP_YEARS = { Florida: 5, 'New York': 6 };
// Claims against government: notice-of-claim (or short filing) deadline, in days.
const GOV_DAYS = { California: 182, Texas: 180, Florida: 1095, 'New York': 90, Illinois: 365, Georgia: 180, Washington: 1095, Colorado: 182 };
const VEHICLE_GROUPS = ['Motor vehicle', 'Uninsured / underinsured motorist (UM/UIM)', 'Trucking / commercial vehicle'];

// ---------- Injury type ----------
const INJURY_TYPES = {
  Physical: ['Soft tissue (whiplash, sprains)', 'Fractures', 'Traumatic brain injury', 'Spinal injury', 'Burns', 'Scarring / disfigurement', 'Amputation', 'Cuts / lacerations', 'Internal injuries'],
  Illness: ['Toxic exposure illness', 'Defective drug illness', 'Contaminated product illness', 'Medical error illness'],
  Psychological: ['PTSD', 'Anxiety', 'Depression', 'Emotional distress'],
  'Aggravation of pre-existing condition': ['Aggravated pre-existing condition (eggshell plaintiff)'],
  Death: ['Wrongful death', 'Survival action'],
};
const PHYSICAL_BY_TIER = [
  [70, 4, 2, 2, 3, 3, 0, 14, 2],
  [6, 52, 5, 10, 7, 8, 1, 6, 5],
  [2, 32, 12, 26, 8, 6, 4, 2, 8],
  [1, 6, 36, 26, 10, 5, 10, 1, 6],
];

function injuryFor(rand, group, caseType, tierIndex, claim) {
  const P = INJURY_TYPES.Physical;
  if (claim === 'Wrongful death' || claim === 'Survival action') return ['Death', claim];
  if (caseType === 'Death case') return ['Death', 'Wrongful death'];
  if (caseType === 'Brain injury') return ['Physical', 'Traumatic brain injury'];
  if (caseType === 'Spinal cord injury') return ['Physical', 'Spinal injury'];
  if (caseType === 'Pharmaceutical') return ['Illness', 'Defective drug illness'];
  if (caseType === 'Toxic exposure' || caseType === 'Occupational illness') return ['Illness', 'Toxic exposure illness'];
  if (caseType === 'Current MDL' && rand() < 0.15) return ['Illness', 'Contaminated product illness'];
  if (caseType === 'Current MDL') return rand() < 0.6 ? ['Illness', 'Defective drug illness'] : ['Illness', 'Toxic exposure illness'];
  if (caseType === 'Defective product' && rand() < 0.5) return ['Illness', 'Contaminated product illness'];
  if (group === 'Medical malpractice' && rand() < 0.55) return ['Illness', 'Medical error illness'];
  if (caseType === 'False imprisonment') return ['Psychological', pick(rand, INJURY_TYPES.Psychological, [25, 25, 10, 40])];
  if ((caseType === 'Assault' || caseType === 'Battery') && rand() < 0.3) return ['Psychological', pick(rand, INJURY_TYPES.Psychological, [50, 20, 10, 20])];
  if (group === 'Sexual abuse / institutional liability' || caseType === 'Abuse by staff') {
    return rand() < 0.85 ? ['Psychological', pick(rand, INJURY_TYPES.Psychological, [45, 20, 20, 15])] : ['Physical', 'Scarring / disfigurement'];
  }
  // Some claims are emotional distress alone (e.g. a bystander who saw a family member hurt),
  // and some make an existing condition worse.
  const r = rand();
  if (r < 0.07) return ['Psychological', pick(rand, INJURY_TYPES.Psychological, [30, 20, 15, 35])];
  if (r < 0.07 + (tierIndex <= 1 ? 0.14 : 0.06)) return ['Aggravation of pre-existing condition', INJURY_TYPES['Aggravation of pre-existing condition'][0]];
  return ['Physical', pick(rand, P, PHYSICAL_BY_TIER[tierIndex])];
}

// ---------- Responsibility: negligence elements and liability basis ----------
const ELEMENT = ['Established', 'Disputed', 'Not required'];
const DAMAGES_PROOF = ['Documented', 'Still developing'];
const LIABILITY_BASIS = [
  'Motor vehicle negligence', 'Premises negligence', 'Professional negligence (malpractice)', 'General negligence',
  'Assault', 'Battery', 'False imprisonment', 'Abuse',
  'Defective product', 'Dog bite', 'Abnormally dangerous activity', 'No-fault benefits',
];

function liabilityBasis(theory, group, caseType) {
  if (theory === 'Intentional tort') {
    if (['Assault', 'Battery', 'False imprisonment'].includes(caseType)) return caseType;
    return caseType === 'Civil rights' ? 'Battery' : 'Abuse';
  }
  if (theory === 'Strict liability') {
    if (caseType === 'Dog bite') return 'Dog bite';
    if (group === "Workers' compensation" || group === 'PIP / no-fault') return 'No-fault benefits';
    if (caseType === 'Toxic exposure' || caseType === 'Explosion / dangerous activity') return 'Abnormally dangerous activity';
    return 'Defective product';
  }
  if (VEHICLE_GROUPS.includes(group)) return 'Motor vehicle negligence';
  if (group === 'Premises liability') return 'Premises negligence';
  if (group === 'Medical malpractice' || group === 'Nursing home abuse & neglect') return 'Professional negligence (malpractice)';
  return 'General negligence';
}

// ---------- Damages claimed ----------
// Expected value = medical bills + lost income + lost future earning capacity
// + pain and suffering + loss of enjoyment of life + impact on family.
function damagesFor(rand, value, medicals, tierIndex, injuryType, group) {
  const between = (a, b) => a + rand() * (b - a);
  const rest = Math.max(0, value - medicals);
  // Workers' comp and PIP pay medical bills and wages only: no pain and suffering.
  const benefitsOnly = group === "Workers' compensation" || group === 'PIP / no-fault';
  const w = {
    lostIncome: benefitsOnly ? between(0.55, 0.8) : injuryType === 'Psychological' ? between(0.05, 0.12) : between(0.1, 0.22),
    futureEarnings: injuryType === 'Death' ? between(0.3, 0.45) : [0, between(0, 0.05), between(0.05, 0.2), between(0.15, 0.35)][tierIndex] * (benefitsOnly ? 1.5 : 1),
    enjoyment: benefitsOnly ? 0 : tierIndex >= 2 ? between(0.08, 0.16) : between(0.03, 0.09),
    familyImpact: benefitsOnly ? 0 : injuryType === 'Death' ? between(0.15, 0.25) : tierIndex === 3 ? between(0.05, 0.1) : rand() < 0.1 ? between(0.02, 0.05) : 0,
  };
  const used = Object.values(w).reduce((a, b) => a + b, 0);
  const scale = benefitsOnly ? 1 / used : used > 0.8 ? 0.8 / used : 1;
  const out = {};
  for (const [k, share] of Object.entries(w)) out[k] = Math.round((rest * share * scale) / 100) * 100;
  out.painSuffering = benefitsOnly ? 0 : Math.max(0, rest - Object.values(out).reduce((a, b) => a + b, 0));
  if (benefitsOnly) out.lostIncome += rest - Object.values(out).reduce((a, b) => a + b, 0);
  return out;
}

export const SOL_STATUS = ['Past due', 'Under 30 days', '1–3 months', '3–6 months', '6–12 months', 'Over 1 year', 'Met (settled)'];

function solRule(state, group, claim, defendant) {
  const yrs = (n) => (n === 1 ? '1 year' : `${n} years`);
  if (group === "Workers' compensation") return { months: WC_YEARS[state] * 12, label: `${state} workers' comp claim · ${yrs(WC_YEARS[state])}` };
  if (group === 'PIP / no-fault') return { months: PIP_YEARS[state] * 12, label: `${state} PIP / no-fault suit · ${yrs(PIP_YEARS[state])}` };
  if (defendant === 'Government entity') return { days: GOV_DAYS[state], label: `${state} claim against government · ${GOV_DAYS[state]} days` };
  if (group === 'Medical malpractice') return { months: MEDMAL_YEARS[state] * 12, label: `${state} medical malpractice · ${yrs(MEDMAL_YEARS[state])}` };
  if (claim === 'Wrongful death') return { months: DEATH_YEARS[state] * 12, label: `${state} wrongful death · ${yrs(DEATH_YEARS[state])}` };
  const n = state === 'Colorado' && VEHICLE_GROUPS.includes(group) ? 3 : PI_YEARS[state];
  return { months: n * 12, label: `${state} personal injury${n !== PI_YEARS[state] ? ' (motor vehicle)' : ''} · ${yrs(n)}` };
}

function solStatus(days) {
  if (days == null) return SOL_STATUS[6];
  if (days < 0) return SOL_STATUS[0];
  if (days < 30) return SOL_STATUS[1];
  if (days < 90) return SOL_STATUS[2];
  if (days < 182) return SOL_STATUS[3];
  if (days < 365) return SOL_STATUS[4];
  return SOL_STATUS[5];
}
// The people on Enrichment and Sequencing who aren't GTM leads, with how often each one gets a case (sample).
const CASE_MANAGERS = TEAM.filter((t) => !GTM_LEADS.includes(t.name)).map((t) => t.name);
const CM_W = CASE_MANAGERS.map((_, i) => 12 - ((i * 4) % 7));
const SOURCES = ['Google Ads', 'TV', 'Attorney referral', 'Former client referral', 'SEO / organic', 'Social media', 'Billboards'];
const SOURCE_W = [20, 14, 34, 10, 9, 7, 6];
// Marketing cost per signed case, by source.
const SOURCE_COST = { 'Google Ads': 1500, TV: 2400, 'Attorney referral': 300, 'Former client referral': 150, 'SEO / organic': 600, 'Social media': 900, Billboards: 1900 };
const FEE_SHARE = 1 / 3; // contingency fee
const SETTLED_STEPS = ['Settlement', 'Liens & disbursement', 'Closed'];
// The stages people see. The sample cases are made from the finer steps above, so each step falls under
// one of these. By the time a signed release is requested the settlement is agreed, so those count as settled.
const STAGES = ['Intake', 'Medical records request', 'Demand', 'Carrier requests', 'Negotiations', 'Signed release requested'];
const NEGOTIATING = 0.2; // of the cases in the Negotiation step, how many show as Negotiations. The rest are still Carrier requests.
const STAGE_OF = {
  'Intake / sign-up': STAGES[0], Investigation: STAGES[0], 'Property damage': STAGES[0],
  Treating: STAGES[1], 'Records & bills': STAGES[1],
  Demand: STAGES[2],
  Negotiation: STAGES[3],
  Settlement: STAGES[5], 'Liens & disbursement': STAGES[5], Closed: STAGES[5],
};
export const SETTLED_STAGES = [STAGES[5]];

// [practice group, share of cases, case types, case type weights, tier weights,
//  liability theory weights, defendant weights, clear-liability chance, specialized team?]
const GROUPS = [
  ['Motor vehicle', 24, ['Auto accident', 'Motorcycle accident', 'Pedestrian accident', 'Bicycle accident', 'Rideshare accident'], [46, 14, 14, 12, 14], [55, 25, 15, 5], [85, 15, 0, 0], [80, 15, 0, 0, 5], 0.7, false],
  ['Uninsured / underinsured motorist (UM/UIM)', 7, ['UM claim', 'UIM claim'], [45, 55], [40, 30, 22, 8], [90, 10, 0, 0], [0, 100, 0, 0, 0], 0.65, false],
  ['PIP / no-fault', 5, ['PIP claim', 'No-fault benefits'], [55, 45], [75, 18, 7, 0], [0, 0, 100, 0], [0, 100, 0, 0, 0], 1, false],
  ['Trucking / commercial vehicle', 6, ['Small commercial vehicle', 'Delivery van', 'Tractor-trailer'], [36, 32, 32], [15, 30, 35, 20], [60, 40, 0, 0], [3, 87, 0, 2, 8], 0.55, false],
  ['Premises liability', 10, ['Slip and fall', 'Trip and fall', 'Dog bite', 'Negligent security', 'Pool accident'], [30, 22, 20, 15, 13], [45, 30, 20, 5], [83, 10, 2, 5], [30, 62, 0, 0, 8], 0.35, false],
  ['Medical malpractice', 6, ['Birth injury', 'Surgical error', 'Misdiagnosis'], [30, 35, 35], [4, 20, 43, 33], [90, 10, 0, 0], [3, 3, 88, 0, 6], 0.15, true],
  ['Nursing home abuse & neglect', 5, ['Bedsores and neglect', 'Falls in care', 'Abuse by staff'], [36, 36, 28], [10, 40, 30, 20], [68, 20, 0, 12], [2, 12, 84, 0, 2], 0.4, false],
  ['Product liability', 5, ['Defective product', 'Auto defect', 'Medical device'], [36, 32, 32], [8, 30, 38, 24], [10, 10, 80, 0], [0, 8, 0, 92, 0], 0.3, true],
  ['Mass torts', 6, ['Pharmaceutical', 'Toxic exposure', 'Current MDL'], [36, 30, 34], [20, 40, 30, 10], [30, 20, 50, 0], [0, 3, 2, 92, 3], 0.4, true],
  ["Workers' compensation", 5, ['Workplace injury', 'Occupational illness'], [70, 30], [50, 30, 17, 3], [0, 0, 100, 0], [0, 100, 0, 0, 0], 1, false],
  ['Catastrophic injury / wrongful death', 5, ['Brain injury', 'Spinal cord injury', 'Death case'], [34, 30, 36], [2, 6, 22, 70], [72, 26, 0, 2], [38, 44, 6, 6, 6], 0.5, true],
  ['Sexual abuse / institutional liability', 4, ['Institutional abuse', 'School or youth program abuse'], [52, 48], [10, 40, 25, 25], [20, 3, 0, 77], [12, 48, 12, 0, 28], 0.3, true],
  ['Intentional torts', 5, ['Assault', 'Battery', 'False imprisonment'], [34, 38, 28], [30, 40, 20, 10], [4, 4, 0, 92], [62, 30, 0, 0, 8], 0.5, false],
  ['Specialty niches', 7, ['Aviation', 'Maritime', 'Premises security', 'Civil rights', 'Explosion / dangerous activity'], [20, 20, 20, 20, 20], [5, 30, 35, 30], [68, 15, 10, 7], [10, 50, 3, 12, 25], 0.35, true],
];
// Exceptions by case type.
const THEORY_BY_TYPE = { 'Explosion / dangerous activity': [5, 5, 90, 0], 'Dog bite': [5, 5, 90, 0], 'Abuse by staff': [10, 10, 0, 80], 'Civil rights': [30, 10, 0, 60] };
const DEFENDANT_BY_TYPE = { 'Rideshare accident': [10, 90, 0, 0, 0], 'Civil rights': [0, 0, 0, 0, 100], 'Auto defect': [0, 0, 0, 100, 0] };
// Medical specials (bills) range per tier, and the multiple of specials a case is worth.
const MEDICALS = { [TIERS[0]]: [3000, 12000], [TIERS[1]]: [12000, 45000], [TIERS[2]]: [45000, 180000], [TIERS[3]]: [180000, 900000] };
// Brings each tier down to size, so that the average settlement is about the TYPICAL_CASE in assumptions.js.
const SIZE = { [TIERS[0]]: 0.74, [TIERS[1]]: 0.46, [TIERS[2]]: 0.28, [TIERS[3]]: 0.175 };
const MULTIPLE = { [TIERS[0]]: [1.8, 3.2], [TIERS[1]]: [2.4, 4], [TIERS[2]]: [3, 5], [TIERS[3]]: [3.5, 8] };
// Days from intake to demand (mostly treatment), and from demand to settlement, per tier.
const TO_DEMAND = { [TIERS[0]]: [75, 150], [TIERS[1]]: [140, 260], [TIERS[2]]: [220, 420], [TIERS[3]]: [120, 300] };
const TO_SETTLE = { [TIERS[0]]: [20, 75], [TIERS[1]]: [35, 120], [TIERS[2]]: [60, 180], [TIERS[3]]: [90, 240] };
// Insurance coverage weights per tier (policy limits, adequate, issues, UM/UIM).
const COVERAGE_BY_TIER = { [TIERS[0]]: [5, 85, 10, 0], [TIERS[1]]: [15, 68, 12, 5], [TIERS[2]]: [40, 38, 15, 7], [TIERS[3]]: [58, 20, 15, 7] };

const today0 = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const monthLabel = (d) => d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
// Month labels for the last 24 months, oldest first ("Jan 2026").
const MONTHS = (() => {
  const t = today0();
  return Array.from({ length: 24 }, (_, i) => monthLabel(new Date(t.getFullYear(), t.getMonth() - 23 + i, 1)));
})();

// ---------- Fields (the spreadsheet's filters; the pivot table picks from them in pivot.js) ----------

export const DIMENSIONS = {
  practiceGroup: { label: 'Practice group', order: GROUPS.map((g) => g[0]) },
  caseType: { label: 'Case type', order: GROUPS.flatMap((g) => g[2]) },
  injuryType: { label: 'Injury type', order: Object.keys(INJURY_TYPES) },
  injury: { label: 'Injury', order: Object.values(INJURY_TYPES).flat() },
  valueTier: { label: 'Value / severity tier', order: TIERS },
  clarity: { label: 'Liability clarity', order: CLARITY },
  coverage: { label: 'Insurance coverage', order: COVERAGE },
  stage: { label: 'Stage', order: STAGES },
  role: { label: 'Handled by', order: ROLES },
  department: { label: 'Department', order: DEPARTMENTS },
  theory: { label: 'Theory of liability', order: THEORIES },
  liabilityBasis: { label: 'Liability basis', order: LIABILITY_BASIS },
  duty: { label: 'Duty', order: ELEMENT },
  breach: { label: 'Breach', order: ELEMENT },
  causation: { label: 'Causation', order: ELEMENT.slice(0, 2) },
  damagesProof: { label: 'Damages (proof)', order: DAMAGES_PROOF },
  defendant: { label: 'Defendant type', order: DEFENDANTS },
  procedure: { label: 'Procedural structure', order: PROCEDURES },
  claim: { label: 'Claim type', order: CLAIMS },
  court: { label: 'Court', order: COURTS },
  state: { label: 'State', order: STATES },
  solStatus: { label: 'SOL deadline', order: SOL_STATUS },
  caseManager: { label: 'Case team lead', order: CASE_MANAGERS },
  source: { label: 'Marketing source', order: SOURCES },
  month: { label: 'Month opened', order: MONTHS },
};

// The pivot table's values. Each one answers its own question, so none repeats another: settlement is
// left out because the fee is always a third of it, and client touchpoints because they mostly follow
// how long a case has been open. of: worked out from the case, where it isn't stored on it. With the agg
// 'ratio' it gives [top, bottom], added up over the cases before dividing.
const settled = (c) => SETTLED_STAGES.includes(c.stage);
export const MEASURES = {
  cases: { section: 'Cases', label: 'Number of cases', format: 'count', aggs: ['count'], plain: true },
  settledShare: { section: 'Cases', label: 'Share of cases settled', format: 'percent', aggs: ['ratio'], plain: true, of: (c) => [settled(c) ? 1 : 0, 1] },
  openValue: { section: 'Money', label: 'Expected value of open cases', format: 'money', aggs: ['sum', 'average', 'min', 'max'], of: (c) => (settled(c) ? null : c.value) },
  fee: { section: 'Money', label: 'Fees earned on settled cases', format: 'money', aggs: ['sum', 'average', 'min', 'max'] },
  settledVsExpected: { section: 'Money', label: 'Settlement as % of expected value', format: 'percent', aggs: ['ratio'], plain: true, of: (c) => (settled(c) ? [c.settlement, c.value] : null) },
  marketingReturn: { section: 'Money', label: 'Fees earned per $1 of marketing', format: 'cents', aggs: ['ratio'], plain: true, of: (c) => [c.fee || 0, c.marketingCost] },
  daysToDemand: { section: 'Speed', label: 'Days from intake to demand', format: 'number', aggs: ['average', 'min', 'max'] },
  daysToSettle: { section: 'Speed', label: 'Days from demand to settlement', format: 'number', aggs: ['average', 'min', 'max'] },
  openDays: { section: 'Speed', label: 'Age of open cases (days)', format: 'number', aggs: ['average', 'min', 'max'], of: (c) => (settled(c) ? null : c.daysOpen) },
  responseHours: { section: 'Client service', label: 'Hours to reply to a client', format: 'number', aggs: ['average', 'min', 'max'] },
};

// Which practice group each case type belongs to.
export const GROUP_OF_TYPE = Object.fromEntries(GROUPS.flatMap((g) => g[2].map((t) => [t, g[0]])));

// ---------- Cases ----------

function stepFor(rand, back) {
  // Older files are further along the workflow.
  const progress = Math.max(0, Math.min(0.999, back / 400 + (rand() - 0.5) * 0.3));
  const total = STEP_TIME.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let i = 0; i < STEP_TIME.length; i++) {
    acc += STEP_TIME[i] / total;
    if (progress < acc) return i;
  }
  return STEP_TIME.length - 1;
}

// Each lead runs a team of case managers, with enough of them that nobody has more open cases than this.
// ASSUMPTION: change the limit here.
export const MOST_CASES = 100;

// The steps between intake and settlement, in order, for the timeline on Activity Mapping by Cases. The
// first four add up to daysToDemand and the last two to daysToSettle. share: the part of that time each
// one takes, as a range. busy: how much client contact there is in each day of it, compared to the others.
export const TIMELINE = [
  { key: 'intake', part: 'daysToDemand', share: [0.05, 0.12], busy: 3 },
  { key: 'treatment', part: 'daysToDemand', share: [0.5, 0.75], busy: 0.7 },
  { key: 'records', part: 'daysToDemand', share: [0.16, 0.34], busy: 0.8 },
  { key: 'demand', part: 'daysToDemand', share: [0.05, 0.13], busy: 1 },
  { key: 'carrier', part: 'daysToSettle', share: [0.3, 0.6], busy: 0.8 },
  { key: 'negotiation', part: 'daysToSettle', share: [0.35, 0.65], busy: 2.4 },
];

// Splits a whole number by weight. The parts are whole numbers that add back up to it.
function split(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let seen = 0, given = 0;
  return weights.map((w) => {
    seen += w;
    const upTo = Math.round((seen / sum) * total);
    const part = upTo - given;
    given = upTo;
    return part;
  });
}

// Days and touchpoints in each step of a settled case.
function timelineOf(i, days, touchpoints) {
  const own = rnd(i + 19000);
  const weights = TIMELINE.map(({ share: [a, b] }) => a + own() * (b - a));
  const inPart = (part) => split(days[part], weights.filter((_, k) => TIMELINE[k].part === part));
  const lengths = [...inPart('daysToDemand'), ...inPart('daysToSettle')];
  const touches = split(touchpoints, lengths.map((d, k) => d * TIMELINE[k].busy * (0.6 + own() * 0.8)));
  return Object.fromEntries(TIMELINE.map(({ key }, k) => [key, { days: lengths[k], touchpoints: touches[k] }]));
}

// list is { n, back }: each case's number and how many days ago it was opened. A case is made
// from its number alone, so it stays the same from one day to the next. Without a list it makes a set of
// 4,000 spread over two years.
function build(list) {
  const shared = rnd(20261211);
  const t = today0();
  const out = [];
  for (let k = 0; k < (list ? list.length : 4000); k++) {
    const i = list ? list[k].n : k;
    const rand = list ? rnd(20261211 + i * 7919) : shared;
    const g = pick(rand, GROUPS, GROUPS.map((x) => x[1]));
    const [practiceGroup, , types, typeW, tierW, theoryW, defW, clearChance, specialized] = g;
    const caseType = pick(rand, types, typeW);
    let valueTier = pick(rand, TIERS, tierW);
    if (caseType === 'Death case') valueTier = TIERS[3];
    const theory = pick(rand, THEORIES, THEORY_BY_TYPE[caseType] || theoryW);
    const defendant = pick(rand, DEFENDANTS, DEFENDANT_BY_TYPE[caseType] || defW);
    const clear = rand() < (theory === 'Strict liability' ? Math.max(clearChance, 0.8) : clearChance);
    const coverage = practiceGroup.startsWith('Uninsured') ? pick(rand, COVERAGE, [0, 0, 20, 80])
      : practiceGroup === 'PIP / no-fault' || practiceGroup === "Workers' compensation" ? pick(rand, COVERAGE, [0, 88, 12, 0])
      : pick(rand, COVERAGE, COVERAGE_BY_TIER[valueTier]);

    let claim = 'Personal injury';
    if (caseType === 'Death case') claim = pick(rand, CLAIMS, [0, 58, 42]);
    else if (practiceGroup === 'Nursing home abuse & neglect') claim = pick(rand, CLAIMS, [80, 15, 5]);
    else if (practiceGroup === 'Medical malpractice' || practiceGroup.startsWith('Trucking')) claim = pick(rand, CLAIMS, [90, 7, 3]);

    const procedure = practiceGroup === 'Mass torts' ? pick(rand, PROCEDURES, [0, 85, 15])
      : practiceGroup === 'Nursing home abuse & neglect' || caseType === 'Civil rights' ? pick(rand, PROCEDURES, [90, 0, 10])
      : practiceGroup === 'Product liability' ? pick(rand, PROCEDURES, [84, 8, 8])
      : 'Single event';

    const between = ([a, b], from = rand) => a + from() * (b - a);
    const logBetween = ([a, b]) => Math.exp(Math.log(a) + rand() * (Math.log(b) - Math.log(a)));
    const bills = Math.round(logBetween(MEDICALS[valueTier]) / 100) * 100;
    const full = Math.round((bills * between(MULTIPLE[valueTier])) / 500) * 500; // before SIZE
    const medicals = Math.round((bills * SIZE[valueTier]) / 100) * 100;
    const value = Math.round((full * SIZE[valueTier]) / 500) * 500;

    // Opened in the last two years, more of them recently.
    const back = list ? list[k].back : Math.floor(729 * (1 - Math.sqrt(rand())));
    const opened = new Date(t.getFullYear(), t.getMonth(), t.getDate() - back);

    // Step. Complex, disputed and catastrophic files are often hard-fought, so they take longer to settle.
    let step = STEPS[stepFor(rand, back)];
    const lateStage = STEPS.indexOf(step) >= STEPS.indexOf('Demand');
    const pastIntake = STEPS.indexOf(step) >= STEPS.indexOf('Investigation');
    const hardChance = specialized ? 0.35
      : lateStage ? 0.04 + (clear ? 0 : 0.08) + (valueTier === TIERS[3] ? 0.3 : 0)
      : valueTier === TIERS[3] ? 0.15 : 0;
    let hard = pastIntake && rand() < hardChance;
    if (step === 'Property damage' && !['Motor vehicle', 'Trucking / commercial vehicle', 'Uninsured / underinsured motorist (UM/UIM)'].includes(practiceGroup)) step = 'Investigation';
    if (step === 'Treating' && practiceGroup === 'Mass torts') step = 'Records & bills';

    let court = 'State court';
    if (practiceGroup === "Workers' compensation") court = "Workers' comp board";
    else if (full > 75000) {
      const fed = procedure !== 'Single event' ? 0.85 : defendant === 'Government entity' ? 0.5 : practiceGroup.startsWith('Trucking') ? 0.35 : 0.1;
      if (rand() < fed && value > 75000) court = 'Federal court';
    }

    // PIP / no-fault claims only come from no-fault states.
    const state = practiceGroup === 'PIP / no-fault' ? pick(rand, NO_FAULT_STATES, [55, 45]) : pick(rand, STATES, STATE_W);

    const [injuryType, injury] = injuryFor(rand, practiceGroup, caseType, TIERS.indexOf(valueTier), claim);

    // Statute of limitations: runs from the injury, which comes a little before intake.
    const injuryDate = new Date(opened.getFullYear(), opened.getMonth(), opened.getDate() - (rand() < 0.08 ? Math.round(between([200, 520])) : Math.round(Math.exp(Math.log(3) + rand() * Math.log(50)))));
    const rule = solRule(state, practiceGroup, claim, defendant);
    const solDate = rule.days != null
      ? new Date(injuryDate.getFullYear(), injuryDate.getMonth(), injuryDate.getDate() + rule.days)
      : new Date(injuryDate.getFullYear(), injuryDate.getMonth() + rule.months, injuryDate.getDate());
    const daysLeft = Math.round((solDate - t) / 864e5);
    if (!hard && !SETTLED_STEPS.includes(step) && step !== 'Intake / sign-up') {
      hard = (daysLeft < 0 && rand() < 0.8) || (daysLeft < 60 && rand() < 0.3);
    }

    // The four negligence elements. Strict liability and intentional torts don't need duty and breach.
    const negligent = theory === 'Negligence' || theory === 'Gross negligence / recklessness';
    const duty = negligent ? (rand() < (practiceGroup === 'Premises liability' ? 0.85 : 0.96) ? ELEMENT[0] : ELEMENT[1]) : ELEMENT[2];
    const breach = negligent ? (rand() < (clear ? 0.9 : 0.25) ? ELEMENT[0] : ELEMENT[1]) : ELEMENT[2];
    const causeDoubt = 0.12 + (practiceGroup === 'Medical malpractice' ? 0.3 : 0) + (injuryType === 'Aggravation of pre-existing condition' ? 0.35 : 0) + (injuryType === 'Illness' ? 0.25 : 0);
    const causation = rand() < causeDoubt ? ELEMENT[1] : ELEMENT[0];

    // Firms settle before the deadline, so hard-fought files near or past it have settled. The rest are
    // in negotiation, or still gathering records.
    const hardReached = hard && rand() < 0.5 && back > 200;
    if (hard) step = daysLeft < 60 && back >= 60 ? 'Settlement' : hardReached ? 'Negotiation' : 'Records & bills';
    const solMet = SETTLED_STEPS.includes(step);
    const solDays = solMet ? null : daysLeft;

    const damagesProof = solMet || STEPS.indexOf(step) >= STEPS.indexOf('Records & bills') ? DAMAGES_PROOF[0] : DAMAGES_PROOF[1];

    const department = specialized ? 'Specialized team' : 'Pre-litigation';

    // Timings, settlement and fee follow from how far the file has got.
    const at = STEPS.indexOf(step);
    const reachedDemand = at >= STEPS.indexOf('Demand');
    const spare = hard ? rnd(i) : rand; // so hard-fought files leave the random numbers of the other cases alone
    const settled = SETTLED_STEPS.includes(step);
    const daysToDemand = reachedDemand ? Math.max(20, Math.min(back - (settled ? 25 : 5), Math.round(between(TO_DEMAND[valueTier], hardReached ? rand : spare)))) : null;
    const daysToSettle = settled ? Math.max(10, Math.min(back - daysToDemand, Math.round(between(TO_SETTLE[valueTier], spare)))) : null;
    const settlement = settled ? Math.round((value * between([0.75, 1.15], spare)) / 500) * 500 : null;
    const source = pick(rand, SOURCES, SOURCE_W);
    // Some clients call every few days and others hardly ever, so the number of touchpoints varies a lot
    // between cases that have been open just as long. They stop once a case has settled.
    rand(); // keeps the numbers that come after this one the same
    const chat = rnd(i + 9000);
    const active = settled ? daysToDemand + daysToSettle : back;
    const touchpoints = Math.round(1 + chat() * 8 + (active / 14) * Math.exp(Math.log(0.3) + chat() * Math.log(12)));
    // Days between intake and demand that fall in this year, counting up to today while the demand is
    // still to come. Blank when the demand went out before this year.
    const yearStart = Math.round((t - new Date(t.getFullYear(), 0, 1)) / 864e5); // days ago
    const untilDemand = reachedDemand ? back - daysToDemand : 0; // days ago
    const ytdToDemand = untilDemand > yearStart ? null : Math.min(back, yearStart) - untilDemand;
    const responseHours = Math.round(Math.exp(Math.log(2) + rand() * Math.log(14)) * 10) / 10;

    out.push({
      opened, practiceGroup, caseType, injuryType, injury, valueTier,
      clarity: clear ? CLARITY[0] : CLARITY[1],
      coverage, stage: step === 'Negotiation' && rnd(i + 5000)() < NEGOTIATING ? STAGES[4] : STAGE_OF[step], role: ROLE_BY_STEP[step], department,
      theory, liabilityBasis: liabilityBasis(theory, practiceGroup, caseType), duty, breach, causation, damagesProof,
      ...damagesFor(rand, value, medicals, TIERS.indexOf(valueTier), injuryType, practiceGroup),
      defendant, procedure, claim, court, state,
      caseManager: pick(rand, CASE_MANAGERS, CM_W),
      source,
      month: monthLabel(opened), value, daysOpen: back, cases: 1,
      medicals, settlement,
      fee: settled ? Math.round(settlement * FEE_SHARE) : null,
      marketingCost: Math.round(SOURCE_COST[source] * between([0.7, 1.3])),
      timeline: settled ? timelineOf(i, { daysToDemand, daysToSettle }, touchpoints) : null,
      daysToDemand, ytdToDemand, daysToSettle, touchpoints, responseHours,
      injuryDate, solDate, solDays, solStatus: solStatus(solDays), solRule: rule.label,
    });
  }
  out.sort((a, b) => a.opened - b.opened);
  const seq = {};
  for (const c of out) {
    const y = c.opened.getFullYear();
    seq[y] = (seq[y] || 0) + 1;
    c.id = `PI-${y}-${String(seq[y]).padStart(4, '0')}`;
  }
  return out.reverse(); // newest first
}

// Our clients' cases. Each one pays the flat fee, so this year's cases times the fee are this year's revenue.
export const RECORDS = build(casesOpened(PRICING.perCase, 730));

// The kinds of case that law firms in Sales Operations handle. They aren't clients, so these are never counted.
export const KINDS_OF_CASE = build();
