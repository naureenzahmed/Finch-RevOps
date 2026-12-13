// SAMPLE DATA (made-up law firms and cases) for the Cases overview page.
// The real firm list for Incoming users is in users-data.js.
// Case `stage` is the index of the current step in `timeline`.

export const SAMPLE_COMPANIES = [
  {
    company: 'Harborline Injury Group',
    state: 'CA',
    cases: [
      { type: 'Car accident', size: 850000, desc: 'Multi-vehicle collision on I-5; client has spinal injuries and lost wages.', stage: 2,
        timeline: [['Intake', '2026-08-04'], ['Medical records', '2026-09-20'], ['Demand', '2026-12-01'], ['Settlement', '2027-03-15']] },
      { type: 'Slip and fall', size: 240000, desc: 'Fall on a wet floor at a grocery store; fractured wrist and hip. Surveillance footage requested.', stage: 1,
        timeline: [['Intake', '2026-10-12'], ['Medical records', '2026-11-30'], ['Demand', '2027-02-10'], ['Settlement', '2027-05-01']] },
    ],
  },
  {
    company: 'Empire Injury Law',
    state: 'NY',
    cases: [
      { type: 'Construction fall', size: 1200000, desc: 'Worker fell from an unsecured ladder on a Midtown job site; two spinal surgeries.', stage: 1,
        timeline: [['Intake', '2026-09-15'], ['Medical records', '2026-11-10'], ['Demand', '2027-01-20'], ['Settlement', '2027-04-30']] },
      { type: 'Pedestrian accident', size: 300000, desc: 'Pedestrian struck by a turning delivery van in a crosswalk; broken leg.', stage: 2,
        timeline: [['Intake', '2026-07-02'], ['Medical records', '2026-08-15'], ['Demand', '2026-12-05'], ['Settlement', '2027-02-28']] },
    ],
  },
  {
    company: 'Lone Star Claims Law',
    state: 'TX',
    cases: [
      { type: 'Truck accident', size: 2400000, desc: '18-wheeler rear-ended the client’s pickup on I-35; client has a traumatic brain injury.', stage: 3,
        timeline: [['Intake', '2026-05-20'], ['Medical records', '2026-06-30'], ['Demand', '2026-09-15'], ['Settlement', '2026-12-30']] },
      { type: 'Dog bite', size: 95000, desc: 'Client bitten by a neighbor’s dog; facial scarring needing surgery.', stage: 1,
        timeline: [['Intake', '2026-10-01'], ['Medical records', '2026-11-05'], ['Demand', '2027-01-15'], ['Settlement', '2027-03-31']] },
    ],
  },
  {
    company: 'Sunbelt Injury Attorneys',
    state: 'FL',
    cases: [
      { type: 'Motorcycle accident', size: 410000, desc: 'Client thrown from a motorcycle after a left-turn collision; shoulder reconstruction on lien.', stage: 2,
        timeline: [['Treatment', '2026-03-01'], ['Medical records', '2026-07-15'], ['Lien review', '2026-11-20'], ['Settlement', '2027-02-28']] },
      { type: 'Car accident', size: 120000, desc: 'Rear-end collision; client in physical therapy for neck and back injuries.', stage: 1,
        timeline: [['Treatment', '2026-08-10'], ['Medical records', '2026-11-01'], ['Lien review', '2027-02-15'], ['Settlement', '2027-05-30']] },
    ],
  },
  {
    company: 'Peachtree Jobsite Injury Law',
    state: 'GA',
    cases: [
      { type: 'Scaffolding fall', size: 1750000, desc: 'Subcontractor’s worker fell two stories when scaffolding gave way; multiple fractures.', stage: 1,
        timeline: [['Intake', '2026-09-01'], ['Medical records', '2026-10-20'], ['Demand', '2027-01-30'], ['Settlement', '2027-06-15']] },
      { type: 'Falling debris', size: 380000, desc: 'Pedestrian hit by debris falling from a site in downtown Atlanta; concussion.', stage: 2,
        timeline: [['Intake', '2026-06-10'], ['Medical records', '2026-07-05'], ['Demand', '2026-11-15'], ['Settlement', '2027-02-20']] },
    ],
  },
  {
    company: 'Cascade Premises Injury Law',
    state: 'WA',
    cases: [
      { type: 'Stairway collapse', size: 65000, desc: 'Tenant injured when a rotted exterior stair gave way; ankle surgery.', stage: 2,
        timeline: [['Intake', '2026-10-05'], ['Medical records', '2026-10-28'], ['Demand', '2026-12-08'], ['Settlement', '2027-01-30']] },
    ],
  },
  {
    company: 'Prairie Product Injury LLP',
    state: 'IL',
    cases: [
      { type: 'Defective medical device', size: 4800000, desc: 'Hip implant failures causing revision surgeries; 140 injured clients signed so far.', stage: 1,
        timeline: [['Intake', '2026-04-15'], ['Medical records', '2026-08-30'], ['Expert review', '2027-02-15'], ['Settlement', '2027-07-01']] },
      { type: 'Burn injury', size: 620000, desc: 'Pressure cooker lid blew off, causing second-degree burns; manufacturer recall issued.', stage: 2,
        timeline: [['Intake', '2026-06-01'], ['Medical records', '2026-08-15'], ['Expert review', '2026-11-30'], ['Settlement', '2027-03-15']] },
    ],
  },
  {
    company: 'Front Range Injury Law',
    state: 'CO',
    cases: [
      { type: 'Scooter crash', size: 900000, desc: 'Brake failure on a rental scooter caused a crash; broken jaw and dental reconstruction.', stage: 2,
        timeline: [['Intake', '2026-07-20'], ['Medical records', '2026-09-10'], ['Demand', '2026-11-25'], ['Settlement', '2027-03-10']] },
      { type: 'Pedestrian accident', size: 150000, desc: 'Pedestrian knocked down by a scooter rider on a sidewalk; knee injury.', stage: 0,
        timeline: [['Intake', '2026-11-28'], ['Medical records', '2027-01-15'], ['Demand', '2027-03-20'], ['Settlement', '2027-06-30']] },
    ],
  },
];
