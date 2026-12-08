// Sample data, anonymized: Company N, Person N, GTM Lead N. Replace with HubSpot data once connected.

export const TODAY = new Date('2026-12-08T12:00:00');

export const INDUSTRIES = [
  'Financial services and insurance',
  'Pharma and life sciences',
  'Technology',
  'Manufacturing',
  'Professional services',
  'Retail and consumer',
  'Other',
];

export const SIZES = ['201-999', '1000-4999', '5000-9999', '10000+'];

export const STAGES = ['Engaged', 'Aware', 'Unaware'];

// Persona slots, with the message and sequences behind each one.
export const SLOTS = [
  {
    id: 'sourcing-dm',
    label: 'Sourcing, decision maker',
    email: 'Sourcing, Decision Maker Automated Sequence',
    linkedin: 'ABM Sourcing DM - GTM Lead 1',
    message: 'Lead with cost control. They own the vendor decision and answer for the spend, so open with what consolidating onto one platform saves in a year and how long switching takes.',
    titles: ['Director, Global Sourcing', 'Head of Indirect Procurement', 'VP, Strategic Sourcing', 'Procurement Category Manager, Services', 'Global Head of Procurement'],
  },
  {
    id: 'sourcing-inf',
    label: 'Sourcing, influencer',
    email: 'Sourcing Influencer Nurture',
    linkedin: 'ABM Sourcing Influencer - GTM Lead 2',
    message: 'Make their evaluation easy. Offer the comparison sheet and the security pack up front, and ask who else sits on the buying committee.',
    titles: ['Senior Buyer, Indirect', 'Sourcing Analyst', 'Procurement Specialist', 'Category Lead, Corporate Services'],
  },
  {
    id: 'ops-dm',
    label: 'Operations, decision maker',
    email: 'Ops Leader Automated Sequence',
    linkedin: 'ABM Ops DM - GTM Lead 1',
    message: 'Talk about the hours their team gets back. Use one customer story from the same industry and offer a 20 minute walkthrough of the workflow they run today.',
    titles: ['VP, Operations', 'Director, Business Operations', 'Chief Operating Officer', 'Head of Shared Services'],
  },
  {
    id: 'finance-dm',
    label: 'Finance, decision maker',
    email: 'Finance Leader Sequence',
    linkedin: 'ABM Finance DM - GTM Lead 3',
    message: 'Open with visibility. They want one view of the spend before it happens, so show the reporting first and the savings second.',
    titles: ['CFO', 'VP, Finance', 'Director, FP&A', 'Corporate Controller'],
  },
  {
    id: 'events',
    label: 'Events and meetings',
    email: 'Events Lead Sequence',
    linkedin: 'ABM Events - GTM Lead 4',
    message: 'Start with their next big event. Ask what went wrong at the last one and show how attendee booking and budgets sit in one place.',
    titles: ['Director, Events', 'Senior Manager, Meetings & Events', 'Head of Corporate Events'],
  },
];

export const REPS = ['GTM Lead 1', 'GTM Lead 2', 'GTM Lead 3', 'GTM Lead 4'];
export const ME = 'GTM Lead 1';

const COMPANIES = [
  [0, 3], [1, 2], [0, 1], [2, 0],
  [0, 0], [1, 1], [3, 2], [5, 3],
  [0, 1], [1, 0], [6, 1], [6, 2],
  [0, 3], [2, 1], [4, 2], [6, 0],
  [5, 1], [0, 2], [2, 0], [1, 3],
  [2, 1], [0, 2], [3, 3], [5, 2],
  [6, 1], [0, 0], [4, 0], [1, 1],
  [0, 3], [4, 1], [5, 0], [3, 2],
];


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

export const ACCOUNTS = [];
export const CONTACTS = [];

let personN = 0;
COMPANIES.forEach(([ind, size], idx) => {
  const id = `a${idx}`;
  const name = `Company ${idx + 1}`;
  const peopleCount = int(2, 6);
  const people = [];
  for (let p = 0; p < peopleCount; p++) {
    const slot = SLOTS[(idx + p) % SLOTS.length];
    personN++;
    const sequenced = rand() < 0.25;
    const contact = {
      id: `c${personN}`,
      name: `Person ${personN}`,
      title: pick(slot.titles),
      accountId: id,
      company: name,
      slotId: slot.id,
      linkedin: rand() < 0.65,
      lastEmail: rand() < 0.7 ? daysAgo(int(sequenced ? 10 : 200, sequenced ? 60 : 1100)) : null,
      lastLinkedin: null,
      sequenced,
    };
    if (contact.linkedin && contact.lastEmail) contact.lastLinkedin = contact.lastEmail;
    people.push(contact);
    CONTACTS.push(contact);
  }

  // Roughly: the first third show intent, the next third went quiet, the rest have not started.
  const kind = idx % 3 === 0 ? 'intent' : idx % 3 === 1 ? 'quiet' : 'cold';
  const points = kind === 'intent' ? int(3, 22) : kind === 'quiet' ? int(0, 4) : 0;
  const stage = points >= 12 ? 'Engaged' : points >= 3 ? 'Aware' : 'Unaware';
  const account = {
    id,
    name,
    industry: INDUSTRIES[ind],
    size: SIZES[size],
    owner: REPS[idx % REPS.length],
    kind,
    stage,
    points,
    people,
    unsequenced: people.filter((c) => !c.sequenced).length,
    emptySeats: int(0, 4),
  };

  if (kind === 'intent') {
    account.visits = int(1, 7);
    account.lastVisit = daysAgo(int(1, 20));
    account.highIntent = int(0, 2);
    account.delta = rand() < 0.5 ? int(3, 10) : 0;
    account.deltaTag = pick(['website intent', 'pricing page', 'webinar signup', 'case study download']);
    if (rand() < 0.2) { account.visits = 0; account.highIntent = 0; account.delta = 0; }
  } else if (kind === 'quiet') {
    account.wasStage = pick(['Engaged', 'Aware']);
    account.wasPoints = account.wasStage === 'Engaged' ? int(12, 20) : int(4, 11);
    account.wasDaysAgo = int(3, 40);
    account.drop = account.wasPoints - points;
    account.dropTags = rand() < 0.5 ? ['high-intent page', 'website intent'] : ['website intent'];
    account.wasQualified = rand() < 0.4;
  }
  ACCOUNTS.push(account);
});

// Contacts take their account's stage, so the Cells table and the Queue agree.
CONTACTS.forEach((c) => { c.stage = ACCOUNTS.find((a) => a.id === c.accountId).stage; });

export const slotById = (id) => SLOTS.find((s) => s.id === id);

export function fmtDate(d) {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isoDate(d) {
  return d.toISOString().slice(0, 10);
}
