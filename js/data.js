// Sample data, anonymized: personal injury law firms in the United States, named Injury Firm N, with
// Person N. The GTM leads are in team.js. Replace with HubSpot data once connected.
import { GTM_LEADS } from './team.js';
import { rng } from './rng.js';

export const TODAY = new Date();
TODAY.setHours(12, 0, 0, 0);

// Employee bands that fit personal injury law firms, smallest first.
export const SIZES = ['1–10', '11–50', '51–200', '201+'];

export const STAGES = ['Hot', 'Engaged', 'Aware', 'Unaware'];

// The kind of injury work a firm mostly does. share is how many of the sample firms do it, and groups are
// the matching practice groups in Revenue Operations (cases-data.js), so the two always agree.
export const AREAS = [
  { name: 'Motor vehicle accidents', share: 0.27, groups: ['Motor vehicle', 'Uninsured / underinsured motorist (UM/UIM)', 'PIP / no-fault'] },
  { name: 'Truck and commercial vehicle accidents', share: 0.11, groups: ['Trucking / commercial vehicle'] },
  { name: 'Premises liability', share: 0.13, groups: ['Premises liability'] },
  { name: 'Workers’ compensation', share: 0.12, groups: ["Workers' compensation"] },
  { name: 'Medical malpractice', share: 0.09, groups: ['Medical malpractice'] },
  { name: 'Catastrophic injury and wrongful death', share: 0.08, groups: ['Catastrophic injury / wrongful death'] },
  { name: 'Mass torts and product liability', share: 0.07, groups: ['Mass torts', 'Product liability'] },
  { name: 'Nursing home abuse and neglect', share: 0.05, groups: ['Nursing home abuse & neglect'] },
  { name: 'Abuse and assault', share: 0.04, groups: ['Sexual abuse / institutional liability', 'Intentional torts'] },
  { name: 'Specialty injury claims', share: 0.04, groups: ['Specialty niches'] },
];
export const AREA_NAMES = AREAS.map((a) => a.name);

// What we sell. All of it costs the flat fee per case on the home page. A referral partner sends cases to a
// Finch partner firm, which pays us that fee.
// why is the reason a firm is matched to it.
export const OFFERINGS = {
  services: { name: 'Pre-litigation services', short: 'Services', why: 'They have no in-house pre-litigation team, so we would run intake, case management, and medical records for them.' },
  demand: { name: 'Demand engine', short: 'Demand', why: 'They have their own pre-litigation team, who would use it to write demands faster.' },
  referral: { name: 'Referral partner', short: 'Referral', why: 'They have no in-house pre-litigation team and few attorneys, so they could refer the cases they cannot take to a Finch partner firm and keep part of the fee.' },
};
export const OFFERING_NAMES = Object.values(OFFERINGS).map((o) => o.name);

// SAMPLE DATA: whether a firm has its own pre-litigation team, which bigger firms usually do. That decides
// the offering that fits them best.
const IN_HOUSE = { '1–10': 0.05, '11–50': 0.35, '51–200': 0.75, '201+': 0.95 };
// Some of the smaller firms without one also have too few attorneys for all their cases.
const TOO_BUSY = { '1–10': 0.3, '11–50': 0.12, '51–200': 0, '201+': 0 };
const bestFit = (name, size) => (rng(`in-house-${name}`)() < IN_HOUSE[size] ? 'demand' : rng(`too-busy-${name}`)() < TOO_BUSY[size] ? 'referral' : 'services');
export const fitOf = (a) => OFFERINGS[a.offering];

// Who we talk to at a firm: three roles for each offering.
const slot = (line, key, role, titles) => ({
  id: `${line}-${key}`,
  line,
  label: `${OFFERINGS[line].name}, ${role}`,
  email: `${OFFERINGS[line].name}, ${role.replace(/\b\w/g, (c) => c.toUpperCase())} Automated Sequence`,
  titles,
});

export const SLOTS = [
  slot('services', 'dm', 'decision maker', ['Managing Partner', 'Founding Partner', 'Senior Partner', 'Director of Operations']),
  slot('services', 'buyer', 'buyer', ['Law Firm Administrator', 'Office Manager', 'Intake Manager']),
  slot('services', 'inf', 'influencer', ['Personal Injury Attorney', 'Senior Paralegal', 'Legal Assistant', 'Intake Specialist']),
  slot('demand', 'dm', 'decision maker', ['Managing Partner', 'Head of Litigation', 'Lead Trial Attorney', 'Senior Partner']),
  slot('demand', 'buyer', 'buyer', ['Pre-Litigation Manager', 'Litigation Manager', 'Case Management Director']),
  slot('demand', 'inf', 'influencer', ['Demand Writer', 'Case Manager', 'Medical Records Specialist', 'Personal Injury Attorney']),
  slot('referral', 'dm', 'decision maker', ['Managing Partner', 'Founding Partner', 'Senior Partner', 'Director of Operations']),
  slot('referral', 'buyer', 'buyer', ['Law Firm Administrator', 'Office Manager', 'Intake Manager']),
  slot('referral', 'inf', 'influencer', ['Personal Injury Attorney', 'Senior Paralegal', 'Legal Assistant', 'Intake Specialist']),
];

export const REPS = GTM_LEADS;
export const ME = 'Meg Richards'; // who is signed in

// Each slot's LinkedIn sequence is owned by one GTM lead.
SLOTS.forEach((s, i) => {
  const role = { dm: 'DM', buyer: 'Buyer', inf: 'Influencer' }[s.id.split('-')[1]];
  s.linkedin = `ABM ${OFFERINGS[s.line].short} ${role} - ${REPS[i % REPS.length]}`;
});

// Small seeded random so the sample data is the same on every load.
let seed = 40;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));

const daysAgo = (n) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return d;
};

// How likely we are to have found someone for each role, by kind of firm. Roles are tried twice, since a
// firm can have more than one person in the same role.
const FILL = AREAS.map((_, i) => SLOTS.map((s, j) => (j < 3 ? 0.32 : 0.18) + ((i * 7 + j * 5) % 9) / 30));
const SIZE_W = [0.3, 0.4, 0.22, 0.08];
const pickSize = () => {
  let r = rand();
  for (let i = 0; i < SIZE_W.length; i++) { r -= SIZE_W[i]; if (r <= 0) return SIZES[i]; }
  return SIZES[SIZES.length - 1];
};
const pickArea = () => {
  let r = rand();
  for (let i = 0; i < AREAS.length; i++) { r -= AREAS[i].share; if (r <= 0) return i; }
  return AREAS.length - 1;
};

// Addresses end in .example, which never belongs to anyone.
export const firmName = (n) => `Injury Firm ${n}`;
const firmDomain = (n) => `injuryfirm${n}.example`;

// How far a past evaluation got, in order.
export const FURTHEST = ['was qualified', 'meeting booked', 'meeting happened', 'reached scoping', 'reached pricing', 'reached legal'];
const LOST_REASONS = [
  { label: 'Lost (SDR)', dated: true },
  { label: 'Lost (SDR): No budget this year', dated: true },
  { label: 'Lost (SDR): Went with incumbent', dated: true },
  { label: 'Lost (Nurture)', dated: true },
  { label: 'Lost - Right Contact Nurture', dated: false },
  { label: 'Lost - Ghosted / Canceled', dated: true },
];

// Committee roles, as shown on My accounts: decision maker, buyer, influencer.
export const ROLES = [
  { key: 'dm', short: 'DM', name: 'decision maker' },
  { key: 'buyer', short: 'B', name: 'buyer' },
  { key: 'inf', short: 'I', name: 'influencer' },
];
const roleOf = (slotId) => (slotId.endsWith('-dm') ? 'dm' : slotId.endsWith('-buyer') ? 'buyer' : 'inf');

// For each role: 'filled' (a direct match), 'fallback' (closest title we have) or 'gap'.
export function committee(account) {
  return ROLES.map((r) => {
    const inRole = account.people.filter((p) => roleOf(p.slotId) === r.key);
    if (!inRole.length) return { ...r, state: 'gap' };
    return { ...r, state: inRole.some((p) => !p.fallback) ? 'filled' : 'fallback' };
  });
}

// The person to call first: a decision maker if there is one, a direct match before a fallback.
export function bestContact(account) {
  const order = (p) => ['dm', 'buyer', 'inf'].indexOf(roleOf(p.slotId)) * 2 + (p.fallback ? 1 : 0);
  return [...account.people].sort((a, b) => order(a) - order(b))[0];
}

export const ACCOUNTS = [];
export const CONTACTS = [];
const ACCOUNT_COUNT = 1500;

let personN = 0;
for (let idx = 0; idx < ACCOUNT_COUNT; idx++) {
  const id = `a${idx}`;
  const name = firmName(idx + 1);
  const area = pickArea();
  const size = pickSize();
  const offering = bestFit(name, size);
  const roles = SLOTS.filter((s) => s.line === offering);
  const people = [];

  const addContact = (s) => {
    personN++;
    const sequenced = rand() < 0.25;
    const linkedin = rand() < 0.65;
    const lastEmail = rand() < 0.7 ? daysAgo(int(sequenced ? 10 : 200, sequenced ? 60 : 1100)) : null;
    const c = {
      id: `c${personN}`,
      name: `Person ${personN}`,
      title: pick(s.titles),
      accountId: id,
      company: name,
      slotId: s.id,
      linkedin,
      lastEmail,
      lastLinkedin: linkedin ? lastEmail : null,
      sequenced,
      fallback: rand() < 0.3,
    };
    people.push(c);
    CONTACTS.push(c);
  };

  [...roles, ...roles].forEach((s, j) => {
    if (rand() < FILL[area][j]) {
      addContact(s);
      if (rand() < 0.2) addContact(s);
    }
  });
  if (!people.length) addContact(pick(roles));

  const r = rand();
  const kind = r < 0.06 ? 'intent' : r < 0.14 ? 'quiet' : 'cold';
  const points = kind === 'intent' ? int(3, 28) : kind === 'quiet' ? int(0, 4) : (rand() < 0.08 ? int(3, 6) : 0);
  const stage = points >= 25 ? 'Hot' : points >= 12 ? 'Engaged' : points >= 3 ? 'Aware' : 'Unaware';

  const account = {
    id,
    name,
    area: AREAS[area].name,
    offering,
    size,
    owner: REPS[idx % REPS.length],
    kind,
    stage,
    points,
    people,
    unsequenced: people.filter((c) => !c.sequenced).length,
  };

  if (kind === 'intent') {
    account.visits = int(1, 7);
    account.lastVisit = daysAgo(int(1, 20));
    account.highIntent = int(0, 2);
    account.delta = rand() < 0.5 ? int(3, 10) : 0;
    account.deltaTag = pick(['website intent', 'pricing page', 'webinar signup', 'case study liked']);
    if (rand() < 0.2) { account.visits = 0; account.highIntent = 0; account.delta = 0; }
    // Recent points are part of the total, and what is left must be a score the rules allow (see points.js).
    if (account.delta && points - account.delta < 2) account.delta = points;
  } else if (kind === 'quiet') {
    account.wasStage = pick(['Engaged', 'Aware']);
    account.wasPoints = account.wasStage === 'Engaged' ? int(12, 20) : int(4, 11);
    account.wasDaysAgo = int(3, 40);
    account.drop = account.wasPoints - points;
    account.dropTags = rand() < 0.5 ? ['high-intent page', 'website intent'] : ['website intent'];
    account.wasQualified = rand() < 0.4;
  }
  account.domain = firmDomain(idx + 1);

  // A past evaluation that did not close, for about one account in eight.
  if (rand() < 0.12) {
    const furthest = pick(FURTHEST);
    const reason = pick(LOST_REASONS);
    account.history = {
      furthest,
      lost: reason.label,
      lostDate: reason.dated ? daysAgo(int(40, 640)) : null,
    };
  }

  // Something the account did recently with our email, if anything.
  if (kind !== 'cold' || account.history || rand() < 0.03) {
    if (rand() < 0.75) account.activity = { what: pick(['Opened an email', 'Opened an email', 'Clicked an email', 'Replied to an email']), daysAgo: int(0, 29) };
  }

  // Points but nothing recent behind them is not intent. An account that got somewhere before
  // went quiet; otherwise nobody has started on it. Uses idx, not rand(), so other accounts stay the same.
  if (kind === 'intent' && !account.visits) {
    if (points >= 12 || account.activity) {
      const now = idx % Math.min(5, points);
      Object.assign(account, {
        kind: 'quiet',
        points: now,
        stage: now >= 3 ? 'Aware' : 'Unaware',
        wasStage: stage,
        wasPoints: points,
        wasDaysAgo: 3 + ((idx * 7) % 38),
        drop: points - now,
        dropTags: ['website intent'],
        wasQualified: idx % 5 < 2,
      });
    } else {
      account.kind = 'cold';
    }
  }

  // Previous stage, for "moved up".
  if (account.delta) {
    const before = points - account.delta;
    account.prevStage = before >= 25 ? 'Hot' : before >= 12 ? 'Engaged' : before >= 3 ? 'Aware' : 'Unaware';
  }

  ACCOUNTS.push(account);
}

export const ACCOUNT_BY_ID = new Map(ACCOUNTS.map((a) => [a.id, a]));

// People already in HubSpot but not linked to their account, who would fill a slot the account is missing.
export const UNLINKED = [];
ACCOUNTS.forEach((a) => {
  const missing = SLOTS.filter((s) => s.line === a.offering && !a.people.some((p) => p.slotId === s.id));
  if (!missing.length || rand() > 0.12) return;
  const s = pick(missing);
  const n = rand() < 0.3 ? int(2, 3) : 1;
  for (let k = 0; k < n; k++) {
    personN++;
    UNLINKED.push({ id: `u${personN}`, name: `Person ${personN}`, title: pick(s.titles), accountId: a.id, slotId: s.id, engaged: rand() < 0.45 });
  }
});

// Target accounts with nobody mapped yet. Not in ACCOUNTS, which lists accounts with at least one contact.
export const NO_CONTACT = Array.from({ length: 420 }, (_, k) => {
  const n = ACCOUNT_COUNT + k + 1;
  const firm = { id: `n${k}`, name: firmName(n), domain: firmDomain(n), area: AREAS[pickArea()].name, size: pickSize(), owner: REPS[n % REPS.length], people: [] };
  return { ...firm, offering: bestFit(firm.name, firm.size) };
});

// Contacts take their account's stage, so every view agrees.
CONTACTS.forEach((c) => { c.stage = ACCOUNT_BY_ID.get(c.accountId).stage; });

// SAMPLE DATA: who has no email on file is made up, and is only ever somebody we have not emailed.
export const noEmail = (p) => !p.lastEmail && !p.sequenced && rng(`no-email-${p.id}`)() < 0.6;

export const slotById = (id) => SLOTS.find((s) => s.id === id);

export function fmtDate(d) {
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

// Deals, each with a qualification answer for budget, authority, need and timeline.
// Each answer is 'yes', 'no', 'unclear' (something written, but not a yes or a no) or 'blank' (nothing written yet).
export const BANT = ['Budget', 'Authority', 'Need', 'Timeline'];
export const DEAL_STAGES = ['Qualified', 'Scoping', 'Pricing', 'Legal'];
const BANT_YES = { Budget: 0.22, Authority: 0.37, Need: 0.86, Timeline: 0.14 };
const REP_TILT = [0.02, -0.08, 0.2, 0.05, -0.02, 0.08];

export const DEALS = Array.from({ length: 420 }, (_, k) => {
  const a = ACCOUNTS[int(0, ACCOUNTS.length - 1)];
  const repIdx = int(0, REPS.length - 1);
  const r = rand();
  const pipeline = r < 0.6 ? 'live' : r < 0.75 ? 'won' : 'lost';
  const stageRoll = rand();
  const reached = stageRoll < 0.45 ? 'Qualified' : stageRoll < 0.72 ? 'Scoping' : stageRoll < 0.9 ? 'Pricing' : 'Legal';
  const waiting = rand() < 0.14;
  const answers = {};
  BANT.forEach((el) => {
    if (waiting) { answers[el] = { v: 'blank' }; return; }
    const u = rand();
    if (u < 0.02) { answers[el] = { v: 'unclear' }; return; }
    const pYes = Math.max(0.02, Math.min(0.97, BANT_YES[el] + REP_TILT[repIdx] * (el === 'Need' ? 0.3 : 1) + (pipeline === 'won' ? 0.25 : 0)));
    answers[el] = { v: rand() < pYes ? 'yes' : 'no', prose: rand() < 0.15 };
  });
  return {
    id: `d${k}`,
    name: a.name,
    rep: REPS[repIdx],
    area: rand() < 0.08 ? null : a.area,
    pipeline,
    reached,
    answers,
  };
});
