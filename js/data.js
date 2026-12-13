// Sample data, anonymized: Company N, Person N, GTM Lead N. Replace with HubSpot data once connected.

export const TODAY = new Date('2026-12-08T12:00:00');

// Employee bands that fit personal injury law firms, smallest first.
export const SIZES = ['1–10', '11–50', '51–200', '201+'];

export const STAGES = ['Hot', 'Engaged', 'Aware', 'Unaware'];

// Industry groups, with what each group uses us for, the proof behind the message,
// and the pain point and value prop for each product line (sourcing, events).
export const INDUSTRIES = [
  {
    name: 'Tech and software',
    useCase: 'Field events, sales kickoffs, user conferences, team offsites',
    proof: { companies: 361, signed: 10, legal: 17, pricing: 28, scoping: 27, qualified: 121 },
    pain: {
      sourcing: ['No single view of vendor spend across teams; contracts signed outside policy by fast-growing departments', 'Several overlapping tools, none mandated, so spend and data scatter'],
      events: ['No org-wide view of meetings and events spend across offices and business units', 'Assistants booking small meetings with no simple path'],
    },
    value: {
      sourcing: ['One view of vendor spend, with policy and approvals applied before anything is signed', 'Sourcing support that gives a lean team time back'],
      events: ['One standard path for meetings across teams and tools, with every booking and dollar in one place', 'A meetings program stood up without hiring, with one view from day one'],
    },
  },
  {
    name: 'Professional services',
    useCase: 'Partner retreats, client events, recruiting weekends',
    proof: { companies: 214, signed: 6, legal: 9, pricing: 15, scoping: 19, qualified: 70 },
    pain: {
      sourcing: ['Each practice buys on its own terms, so the firm pays different rates for the same thing'],
      events: ['Client events run by each office with its own vendors and no shared budget view'],
    },
    value: {
      sourcing: ['Firm-wide rates and one approval path, without slowing partners down'],
      events: ['Every client event on one budget, with the firm brand kept consistent'],
    },
  },
  {
    name: 'Financial services and insurance',
    useCase: 'Advisor conferences, client summits, board meetings',
    proof: { companies: 402, signed: 8, legal: 21, pricing: 33, scoping: 30, qualified: 140 },
    pain: {
      sourcing: ['Compliance needs an audit trail for every vendor, and today it lives in inboxes'],
      events: ['Client entertainment spend is hard to report and harder to cap'],
    },
    value: {
      sourcing: ['An audit-ready record of every vendor decision, built as the work happens'],
      events: ['Caps and reporting on client entertainment, applied before the booking'],
    },
  },
  {
    name: 'Pharma and life sciences',
    useCase: 'HCP meetings, medical congresses, investigator meetings',
    proof: { companies: 188, signed: 9, legal: 12, pricing: 14, scoping: 11, qualified: 52 },
    pain: {
      sourcing: ['HCP spend rules differ by country and are tracked by hand'],
      events: ['Medical meetings need transparency reporting that takes weeks to assemble'],
    },
    value: {
      sourcing: ['Country rules for HCP spend checked at the point of purchase'],
      events: ['Transparency reports produced from the bookings themselves'],
    },
  },
  {
    name: 'Manufacturing and industrial',
    useCase: 'Plant visits, dealer meetings, trade shows',
    proof: { companies: 233, signed: 4, legal: 8, pricing: 12, scoping: 16, qualified: 81 },
    pain: {
      sourcing: ['Indirect spend is an afterthought next to direct materials, so nobody owns it'],
      events: ['Trade show costs are spread across regions and only added up after the fact'],
    },
    value: {
      sourcing: ['Indirect spend managed without adding headcount to procurement'],
      events: ['One trade show budget, tracked as it is spent'],
    },
  },
  {
    name: 'Consumer and retail',
    useCase: 'Store openings, buyer meetings, brand events',
    proof: { companies: 176, signed: 3, legal: 6, pricing: 9, scoping: 13, qualified: 64 },
    pain: {
      sourcing: ['Seasonal peaks mean rushed buying and off-contract rates'],
      events: ['Brand events planned by marketing with no link to finance'],
    },
    value: {
      sourcing: ['Contracted rates held through the busy season'],
      events: ['Brand events planned and paid for in one place finance can see'],
    },
  },
  {
    name: 'Media and entertainment',
    useCase: 'Premieres, press junkets, talent travel',
    proof: { companies: 58, signed: 0, legal: 2, pricing: 4, scoping: 6, qualified: 21 },
    tag: 'no client to point at',
    pain: {
      sourcing: ['Production budgets move daily and vendor commitments lag behind'],
      events: ['Premieres and junkets booked by many hands at the last minute'],
    },
    value: {
      sourcing: ['Vendor commitments that keep up with the production budget'],
      events: ['Last-minute bookings with the budget still in view'],
    },
  },
  {
    name: 'Transport, logistics and energy',
    useCase: 'Safety summits, site visits, customer days',
    proof: { companies: 97, signed: 1, legal: 3, pricing: 6, scoping: 8, qualified: 33 },
    tag: 'thin proof',
    tagTone: 'amber',
    pain: {
      sourcing: ['Remote sites buy locally with no central view'],
      events: ['Site visits and safety summits organised by each region separately'],
    },
    value: {
      sourcing: ['Local buying at remote sites, visible centrally'],
      events: ['Regional events on one calendar and one budget'],
    },
  },
  {
    name: 'Public sector and nonprofit',
    useCase: 'Board meetings, donor events, conferences',
    proof: { companies: 84, signed: 1, legal: 2, pricing: 5, scoping: 7, qualified: 30 },
    tag: 'thin proof',
    tagTone: 'amber',
    pain: {
      sourcing: ['Every purchase needs to show it was competitive, and that takes paperwork'],
      events: ['Donor events must show every dollar was well spent'],
    },
    value: {
      sourcing: ['Competitive buying shown automatically, without the paperwork'],
      events: ['A clear account of every event dollar for the board and donors'],
    },
  },
];

export const INDUSTRY_NAMES = INDUSTRIES.map((i) => i.name);

// Persona slots: two product lines, three roles each.
const slot = (id, line, role, titles, message) => ({
  id,
  line,
  label: `${line === 'sourcing' ? 'Sourcing' : 'Events'}, ${role}`,
  email: `${line === 'sourcing' ? 'Sourcing' : 'Events'}, ${role.replace(/\b\w/g, (c) => c.toUpperCase())} Automated Sequence`,
  titles,
  message,
});

export const SLOTS = [
  slot('sourcing-dm', 'sourcing', 'decision maker', ['Director, Global Sourcing', 'Head of Indirect Procurement', 'VP, Strategic Sourcing', 'Global Head of Procurement'],
    'Lead with cost control. They own the vendor decision and answer for the spend, so open with what consolidating onto one platform saves in a year and how long switching takes.'),
  slot('sourcing-buyer', 'sourcing', 'buyer', ['Procurement Category Manager, Services', 'Senior Buyer, Indirect', 'Category Lead, Corporate Services'],
    'Make the buying easy. Offer the comparison sheet and pricing up front, and show how approvals run.'),
  slot('sourcing-inf', 'sourcing', 'influencer', ['Sourcing Analyst', 'Procurement Specialist', 'Procurement Operations Manager'],
    'Make their evaluation easy. Offer the security pack and a sandbox, and ask who else sits on the buying committee.'),
  slot('events-dm', 'events', 'decision maker', ['VP, Corporate Events', 'Head of Meetings & Events', 'Director, Global Events'],
    'Start with their next big event. Ask what went wrong at the last one and show how attendee booking and budgets sit in one place.'),
  slot('events-buyer', 'events', 'buyer', ['Senior Manager, Meetings & Events', 'Events Procurement Manager', 'Meetings Program Manager'],
    'Show the booking flow. They run the program day to day, so walk through one meeting from request to invoice.'),
  slot('events-inf', 'events', 'influencer', ['Executive Assistant', 'Event Coordinator', 'Office Manager'],
    'Talk about time back. They book the small meetings, so show the two-minute path for a team offsite.'),
];

export const REPS = ['GTM Lead 1', 'GTM Lead 2', 'GTM Lead 3', 'GTM Lead 4'];
export const ME = 'GTM Lead 1';

// Each slot's LinkedIn sequence is owned by one GTM lead.
SLOTS.forEach((s, i) => {
  s.linkedin = `ABM ${s.label.replace(', decision maker', ' DM').replace(', buyer', ' Buyer').replace(', influencer', ' Influencer')} - ${REPS[i % REPS.length]}`;
});

// Small seeded random so the sample data is the same on every load.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));

const daysAgo = (n) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return d;
};

// How likely each industry is to have each slot filled, so the matrix has a shape.
const FILL = INDUSTRIES.map((ind, i) => SLOTS.map((s, j) => {
  const base = s.line === 'sourcing' ? 0.32 : 0.18;
  const tilt = ((i * 7 + j * 5) % 9) / 30;
  return Math.min(0.75, base + tilt + (ind.name.startsWith('Pharma') ? 0.15 : 0));
}));
const SIZE_W = [0.3, 0.4, 0.22, 0.08];
const pickSize = () => {
  let r = rand();
  for (let i = 0; i < SIZE_W.length; i++) { r -= SIZE_W[i]; if (r <= 0) return SIZES[i]; }
  return SIZES[SIZES.length - 1];
};
const IND_W = [0.17, 0.13, 0.2, 0.09, 0.11, 0.1, 0.05, 0.08, 0.07];
const pickIndustry = () => {
  let r = rand();
  for (let i = 0; i < IND_W.length; i++) { r -= IND_W[i]; if (r <= 0) return i; }
  return IND_W.length - 1;
};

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
  const name = `Company ${idx + 1}`;
  const ind = pickIndustry();
  const size = pickSize();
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

  SLOTS.forEach((s, j) => {
    if (rand() < FILL[ind][j]) {
      addContact(s);
      if (rand() < 0.2) addContact(s);
    }
  });
  if (!people.length) addContact(pick(SLOTS));

  const r = rand();
  const kind = r < 0.06 ? 'intent' : r < 0.14 ? 'quiet' : 'cold';
  const points = kind === 'intent' ? int(3, 28) : kind === 'quiet' ? int(0, 4) : (rand() < 0.08 ? int(3, 6) : 0);
  const stage = points >= 25 ? 'Hot' : points >= 12 ? 'Engaged' : points >= 3 ? 'Aware' : 'Unaware';
  const filled = new Set(people.map((p) => p.slotId)).size;

  const account = {
    id,
    name,
    industry: INDUSTRIES[ind].name,
    size,
    owner: REPS[idx % REPS.length],
    kind,
    stage,
    points,
    people,
    unsequenced: people.filter((c) => !c.sequenced).length,
    emptySeats: SLOTS.length - filled,
  };

  if (kind === 'intent') {
    account.visits = int(1, 7);
    account.lastVisit = daysAgo(int(1, 20));
    account.highIntent = int(0, 2);
    account.delta = rand() < 0.5 ? int(3, 10) : 0;
    account.deltaTag = pick(['website intent', 'pricing page', 'webinar signup', 'case study download']);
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
  account.domain = `company${idx + 1}.com`;

  // A past evaluation that did not close, for about one account in eight.
  if (rand() < 0.12) {
    const furthest = pick(FURTHEST);
    const reason = pick(LOST_REASONS);
    account.history = {
      furthest,
      lost: reason.label,
      lostDate: reason.dated ? daysAgo(int(60, 1400)) : null,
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
  const missing = SLOTS.filter((s) => !a.people.some((p) => p.slotId === s.id));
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
  return { id: `n${k}`, name: `Company ${n}`, domain: `company${n}.com`, industry: INDUSTRIES[pickIndustry()].name, size: pickSize(), owner: REPS[n % REPS.length] };
});

// Contacts take their account's stage, so every view agrees.
CONTACTS.forEach((c) => { c.stage = ACCOUNT_BY_ID.get(c.accountId).stage; });

export const slotById = (id) => SLOTS.find((s) => s.id === id);

export function fmtDate(d) {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

// Deals, each with a qualification answer for budget, authority, need and timeline.
// Each answer is 'yes', 'no', 'unclear' (something written, but not a yes or a no) or 'blank' (nothing written yet).
export const BANT = ['Budget', 'Authority', 'Need', 'Timeline'];
export const DEAL_STAGES = ['Qualified', 'Scoping', 'Pricing', 'Legal'];
const BANT_YES = { Budget: 0.22, Authority: 0.37, Need: 0.86, Timeline: 0.14 };
const REP_TILT = [-0.06, 0.02, -0.08, 0.2];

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
    industry: rand() < 0.08 ? null : a.industry,
    pipeline,
    reached,
    answers,
  };
});
