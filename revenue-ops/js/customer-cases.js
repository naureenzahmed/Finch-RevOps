// The personal injury cases behind each customer's revenue, shown in the company panel.
// SAMPLE DATA: made-up cases with only a number, never a client's name.
// Finch earns its share of the firm's contingency fee on each one, so all of a customer's
// cases together come to the "Pricing model" part of its expected revenue.

import { rng } from '../../js/rng.js';
import { PRICING, SAAS } from './assumptions.js';
import { usersOf } from './company-users.js';

const PER_DOLLAR = PRICING.share * PRICING.example.contingency; // what Finch earns on each dollar of case value
const PEOPLE_PER_CASE = 8; // about how many of the firm's users work on the same case

// The same stages as the pivot table on Activity Mapping, with how common each one is.
const STAGES = [['Intake', 4], ['Medical records request', 6], ['Demand', 4], ['Carrier requests', 5], ['Negotiations', 1], ['Signed release requested', 3]];

// Type of case, how common it is, a typical value, and what happened.
const TYPES = [
  ['Car accident', 12, 220, ['Rear-ended at a red light. Neck and back injuries.', 'Hit by a driver who ran a stop sign. Broken collarbone.', 'Multi-car pileup on a highway. Herniated disc and lost wages.']],
  ['Truck accident', 5, 1500, ['Pickup struck by an 18-wheeler that changed lanes. Spinal injury.', 'Delivery truck lost its brakes on a hill. Several fractures.', 'Semi-truck jackknifed in the rain. Traumatic brain injury.']],
  ['Motorcycle accident', 5, 620, ['Rider hit by a car turning left. Shoulder reconstruction.', 'Rider forced off the road by a merging car. Broken leg.']],
  ['Pedestrian accident', 5, 540, ['Struck in a marked crosswalk by a turning van. Broken hip.', 'Hit while crossing at night. Concussion and knee surgery.']],
  ['Rideshare accident', 5, 260, ['Passenger hurt when the rideshare driver ran a light. Whiplash.', 'Rideshare car hit from the side. Fractured ribs.']],
  ['Slip and fall', 8, 170, ['Fell on an unmarked wet floor in a grocery store. Fractured wrist.', 'Tripped on a broken stair in an apartment building. Torn ligament.']],
  ['Construction accident', 4, 1250, ['Fell from scaffolding with no guardrail. Two spinal surgeries.', 'Struck by a falling beam on a job site. Crushed foot.']],
  ['Medical malpractice', 3, 1700, ['Infection missed after surgery. Long hospital stay.', 'Delayed diagnosis of a stroke. Permanent loss of movement.']],
  ['Defective product', 3, 780, ['Battery caught fire while charging. Second-degree burns.', 'Power tool guard failed. Partial loss of a finger.']],
  ['Dog bite', 4, 95, ['Bitten by a neighbor’s dog. Scarring on the arm.', 'Attacked by an unleashed dog in a park. Nerve damage in the hand.']],
  ['Nursing home neglect', 2, 690, ['Resident developed severe bedsores. Hospital care needed.', 'Resident fell after staff missed safety checks. Broken hip.']],
  ['Wrongful death', 2, 2900, ['Fatal crash caused by a speeding driver. Claim brought by the family.', 'Fatal fall at a work site. Claim brought by the family.']],
];

const made = new Map();

// The same customer always gets the same cases, the most revenue first.
export function casesOf(c) {
  if (made.has(c.company)) return made.get(c.company);
  const r = rng(`cases-${c.company}`);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const weighted = (list) => {
    let x = r() * list.reduce((s, t) => s + t[1], 0);
    return list.find((t) => (x -= t[1]) < 0) || list[0];
  };
  const count = Math.round(usersOf(c).reduce((s, p) => s + p.cases, 0) / PEOPLE_PER_CASE);
  const cases = [];
  let number = 1000 + Math.floor(r() * 4000);
  for (let i = 0; i < count; i++) {
    const [type, , typical, stories] = weighted(TYPES);
    number += 1 + Math.floor(r() * 9);
    cases.push({ id: `Case ${number}`, type, about: pick(stories), stage: weighted(STAGES)[0], value: typical * Math.exp((r() - 0.5) * 1.6) });
  }
  // Bring the values to the size that gives the customer's revenue, in round thousands.
  const target = (c.expected - SAAS.perUserMonthly * c.currentUsers) / PER_DOLLAR;
  const scale = target / cases.reduce((s, x) => s + x.value, 0);
  cases.forEach((x) => { x.value = Math.round((x.value * scale) / 1000) * 1000; });
  cases.sort((a, b) => b.value - a.value);
  cases[0].value += Math.round((target - cases.reduce((s, x) => s + x.value, 0)) / 1000) * 1000;
  cases.forEach((x) => { x.revenue = x.value * PER_DOLLAR; });
  made.set(c.company, cases);
  return cases;
}
