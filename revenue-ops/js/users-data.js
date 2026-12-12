// SAMPLE DATA (made up companies, people and cases) for the Incoming users
// page — replace with real records. Case `stage` is the index of the
// current step in `timeline`.

export const COMPANIES = [
  {
    company: 'Harborline Injury Group',
    industry: 'Legal services',
    state: 'CA',
    employees: 140,
    dealSize: 420000,
    summary: 'Mid-size plaintiff firm in Los Angeles and San Diego handling high-volume personal injury cases.',
    specialty: 'Motor vehicle accidents and slip-and-fall injuries, with an in-house medical records team.',
    terms: 'Annual contract, 40 seats, billed quarterly. 60-day notice to cancel.',
    preLitDays: 210,
    currentUsers: 34,
    incoming: [
      { name: 'Jordan Ellis', role: 'Case manager', start: '2026-12-15' },
      { name: 'Renee Castillo', role: 'Paralegal', start: '2027-01-05' },
      { name: 'Wes Nakamura', role: 'Associate attorney', start: '2027-01-12' },
    ],
    cases: [
      { type: 'Car accident', size: 850000, desc: 'Multi-vehicle collision on I-5; client has spinal injuries and lost wages.', stage: 2,
        timeline: [['Intake', '2026-08-04'], ['Medical records', '2026-09-20'], ['Demand', '2026-12-01'], ['Settlement', '2027-03-15']] },
      { type: 'Slip and fall', size: 240000, desc: 'Fall on a wet floor at a grocery store; fractured wrist and hip. Surveillance footage requested.', stage: 1,
        timeline: [['Intake', '2026-10-12'], ['Medical records', '2026-11-30'], ['Demand', '2027-02-10'], ['Settlement', '2027-05-01']] },
    ],
    feedback: [
      { from: 'Managing partner', date: '2026-11-18', text: 'Medical chronology saves our paralegals hours per file. Want bulk upload for records.' },
    ],
  },
  {
    company: 'Empire Injury Law',
    industry: 'Legal services',
    state: 'NY',
    employees: 45,
    dealSize: 160000,
    summary: 'Boutique Manhattan firm representing injured construction workers and pedestrians.',
    specialty: 'Construction falls under New York Labor Law and pedestrian knockdowns.',
    terms: 'Monthly plan, 12 seats, card on file. Cancel anytime.',
    preLitDays: 150,
    currentUsers: 11,
    incoming: [
      { name: 'Ana Ruiz', role: 'Intake specialist', start: '2026-12-21' },
    ],
    cases: [
      { type: 'Construction fall', size: 1200000, desc: 'Worker fell from an unsecured ladder on a Midtown job site; two spinal surgeries.', stage: 1,
        timeline: [['Intake', '2026-09-15'], ['Medical records', '2026-11-10'], ['Demand', '2027-01-20'], ['Settlement', '2027-04-30']] },
      { type: 'Pedestrian accident', size: 300000, desc: 'Pedestrian struck by a turning delivery van in a crosswalk; broken leg.', stage: 2,
        timeline: [['Intake', '2026-07-02'], ['Medical records', '2026-08-15'], ['Demand', '2026-12-05'], ['Settlement', '2027-02-28']] },
    ],
    feedback: [
      { from: 'Founding partner', date: '2026-11-02', text: 'Great for intake, but we need Spanish-language client forms.' },
      { from: 'Paralegal', date: '2026-10-14', text: 'Calendar sync with Outlook drops events sometimes.' },
    ],
  },
  {
    company: 'Lone Star Claims Partners',
    industry: 'Insurance',
    state: 'TX',
    employees: 620,
    dealSize: 1350000,
    summary: 'Third-party claims administrator handling bodily injury claims for commercial auto and homeowner insurers in Texas.',
    specialty: 'Bodily injury claims from trucking accidents and homeowner liability.',
    terms: 'Three-year enterprise agreement, 150 seats, annual prepay with SSO.',
    preLitDays: 120,
    currentUsers: 118,
    incoming: [
      { name: 'Caleb Morgan', role: 'Claims adjuster', start: '2026-12-14' },
      { name: 'Ivy Chen', role: 'Claims adjuster', start: '2026-12-14' },
      { name: 'Luis Herrera', role: 'Team lead', start: '2027-01-04' },
      { name: 'Dana Fisher', role: 'Analyst', start: '2027-01-18' },
    ],
    cases: [
      { type: 'Truck accident', size: 2400000, desc: 'Insured 18-wheeler rear-ended a pickup on I-35; driver has a traumatic brain injury.', stage: 3,
        timeline: [['Claim opened', '2026-05-20'], ['Medical records', '2026-06-30'], ['Demand', '2026-09-15'], ['Settlement', '2026-12-30']] },
      { type: 'Dog bite', size: 95000, desc: 'Neighbor bitten by an insured homeowner’s dog; facial scarring needing surgery.', stage: 1,
        timeline: [['Claim opened', '2026-10-01'], ['Medical records', '2026-11-05'], ['Demand', '2027-01-15'], ['Settlement', '2027-03-31']] },
    ],
    feedback: [
      { from: 'VP of Claims', date: '2026-11-25', text: 'Reporting is strong. Need role-based permissions before the next rollout wave.' },
    ],
  },
  {
    company: 'Sunbelt Medical Partners',
    industry: 'Healthcare',
    state: 'FL',
    employees: 1800,
    dealSize: 980000,
    summary: 'Physician group with 30 clinics treating accident victims on medical liens while their injury cases resolve.',
    specialty: 'Orthopedics and pain management for car and motorcycle accident patients.',
    terms: 'Annual contract, 80 seats, HIPAA BAA signed. Net-45 invoicing.',
    preLitDays: 240,
    currentUsers: 62,
    incoming: [
      { name: 'Grace Holloway', role: 'Lien coordinator', start: '2027-01-11' },
      { name: 'Omar Siddiqui', role: 'Billing manager', start: '2027-01-11' },
    ],
    cases: [
      { type: 'Motorcycle accident', size: 410000, desc: 'Patient thrown from a motorcycle after a left-turn collision; shoulder reconstruction on lien.', stage: 2,
        timeline: [['Treatment', '2026-03-01'], ['Billing', '2026-07-15'], ['Lien review', '2026-11-20'], ['Payout', '2027-02-28']] },
      { type: 'Car accident', size: 120000, desc: 'Rear-end collision; patient in physical therapy for neck and back injuries.', stage: 1,
        timeline: [['Treatment', '2026-08-10'], ['Billing', '2026-11-01'], ['Lien review', '2027-02-15'], ['Payout', '2027-05-30']] },
    ],
    feedback: [
      { from: 'Practice administrator', date: '2026-10-29', text: 'Lien tracking is clearer than our old spreadsheet. Want automatic reminders to firms.' },
    ],
  },
  {
    company: 'Peachtree Builders Risk Group',
    industry: 'Construction',
    state: 'GA',
    employees: 260,
    dealSize: 540000,
    summary: 'In-house risk team for a commercial builder, managing injury claims from job sites.',
    specialty: 'Worker and bystander injuries on active construction sites.',
    terms: 'Annual contract, 25 seats, billed annually. Auto-renews.',
    preLitDays: 300,
    currentUsers: 19,
    incoming: [
      { name: 'Tessa Grant', role: 'Risk analyst', start: '2026-12-28' },
      { name: 'Marcus Webb', role: 'Project counsel', start: '2027-02-01' },
    ],
    cases: [
      { type: 'Scaffolding fall', size: 1750000, desc: 'Subcontractor’s worker fell two stories when scaffolding gave way; multiple fractures.', stage: 1,
        timeline: [['Notice', '2026-09-01'], ['Medical records', '2026-10-20'], ['Demand', '2027-01-30'], ['Settlement', '2027-06-15']] },
      { type: 'Falling debris', size: 380000, desc: 'Pedestrian hit by debris falling from a site in downtown Atlanta; concussion.', stage: 2,
        timeline: [['Notice', '2026-06-10'], ['Medical records', '2026-07-05'], ['Demand', '2026-11-15'], ['Settlement', '2027-02-20']] },
    ],
    feedback: [
      { from: 'Director of Risk', date: '2026-11-08', text: 'Document review works well. Exports to Excel need better formatting.' },
    ],
  },
  {
    company: 'Cascade Residential Properties',
    industry: 'Real estate',
    state: 'WA',
    employees: 22,
    dealSize: 85000,
    summary: 'Seattle property manager handling injury claims from tenants and visitors at its buildings.',
    specialty: 'Premises injuries: stairs, lighting, pools and parking areas.',
    terms: 'Small-business plan, 8 seats, billed annually.',
    preLitDays: 90,
    currentUsers: 7,
    incoming: [
      { name: 'Ben Ortiz', role: 'Claims coordinator', start: '2027-01-04' },
    ],
    cases: [
      { type: 'Stairway collapse', size: 65000, desc: 'Tenant injured when a rotted exterior stair gave way; ankle surgery.', stage: 2,
        timeline: [['Notice', '2026-10-05'], ['Medical records', '2026-10-28'], ['Demand', '2026-12-08'], ['Settlement', '2027-01-30']] },
    ],
    feedback: [
      { from: 'Operations manager', date: '2026-11-30', text: 'Affordable and simple. Site managers need a lighter-weight login.' },
    ],
  },
  {
    company: 'Prairie Product Injury LLP',
    industry: 'Legal services',
    state: 'IL',
    employees: 310,
    dealSize: 760000,
    summary: 'Chicago firm representing people injured by defective products, with a national referral network.',
    specialty: 'Injuries from defective medical devices and household products.',
    terms: 'Two-year contract, 60 seats, billed semi-annually.',
    preLitDays: 365,
    currentUsers: 48,
    incoming: [
      { name: 'Hailey Brooks', role: 'Injury case coordinator', start: '2026-12-16' },
      { name: 'Ethan Park', role: 'Associate attorney', start: '2027-01-19' },
      { name: 'Nina Alvarez', role: 'Paralegal', start: '2027-01-19' },
    ],
    cases: [
      { type: 'Defective medical device', size: 4800000, desc: 'Hip implant failures causing revision surgeries; 140 injured clients signed so far.', stage: 1,
        timeline: [['Intake', '2026-04-15'], ['Medical records', '2026-08-30'], ['Expert review', '2027-02-15'], ['Filing', '2027-07-01']] },
      { type: 'Burn injury', size: 620000, desc: 'Pressure cooker lid blew off, causing second-degree burns; manufacturer recall issued.', stage: 2,
        timeline: [['Intake', '2026-06-01'], ['Medical records', '2026-08-15'], ['Expert review', '2026-11-30'], ['Filing', '2027-03-15']] },
    ],
    feedback: [
      { from: 'Partner', date: '2026-11-21', text: 'Need client-level dashboards for large injury groups. Search is fast.' },
    ],
  },
  {
    company: 'Front Range Mobility',
    industry: 'Technology',
    state: 'CO',
    employees: 75,
    dealSize: 230000,
    summary: 'E-scooter and bike-share app in Denver whose legal team handles rider and pedestrian injury claims.',
    specialty: 'Scooter and bike crashes involving riders and pedestrians.',
    terms: 'Annual contract, 15 seats, billed annually with SSO.',
    preLitDays: 180,
    currentUsers: 13,
    incoming: [
      { name: 'Sofia Lindqvist', role: 'Claims counsel', start: '2027-01-06' },
    ],
    cases: [
      { type: 'Scooter crash', size: 900000, desc: 'Rider claims a brake failure caused a crash; broken jaw and dental reconstruction.', stage: 2,
        timeline: [['Notice', '2026-07-20'], ['Medical records', '2026-09-10'], ['Demand', '2026-11-25'], ['Settlement', '2027-03-10']] },
      { type: 'Pedestrian accident', size: 150000, desc: 'Pedestrian knocked down by a scooter rider on a sidewalk; knee injury.', stage: 0,
        timeline: [['Notice', '2026-11-28'], ['Medical records', '2027-01-15'], ['Demand', '2027-03-20'], ['Settlement', '2027-06-30']] },
    ],
    feedback: [
      { from: 'General counsel', date: '2026-10-22', text: 'Clean interface. Would like an API to push claims from our support tool.' },
    ],
  },
];

export const DEAL_SIZES = [
  { id: 'lt250', label: 'Under $250k', test: (v) => v < 250000 },
  { id: '250-750', label: '$250k – $750k', test: (v) => v >= 250000 && v < 750000 },
  { id: '750-1m5', label: '$750k – $1.5M', test: (v) => v >= 750000 && v < 1500000 },
  { id: 'gte1m5', label: '$1.5M and up', test: (v) => v >= 1500000 },
];

export const EMPLOYEE_BANDS = [
  { id: '1-50', label: '1 – 50', test: (v) => v <= 50 },
  { id: '51-200', label: '51 – 200', test: (v) => v > 50 && v <= 200 },
  { id: '201-1000', label: '201 – 1,000', test: (v) => v > 200 && v <= 1000 },
  { id: '1000+', label: '1,000+', test: (v) => v > 1000 },
];

export const STATE_NAMES = {
  CA: 'California', CO: 'Colorado', FL: 'Florida', GA: 'Georgia',
  IL: 'Illinois', NY: 'New York', TX: 'Texas', WA: 'Washington',
};
