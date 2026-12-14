// The personal injury cases behind each customer's revenue, shown in the company panel.
// SAMPLE DATA: made-up cases with only a number, never a client's name.
// Finch earns the same flat fee on each one, so a customer's cases for the year times that fee come to
// its expected revenue.

import { rng } from '../../js/rng.js';
import { PRICING } from './assumptions.js';

// How many cases a customer's expected revenue stands for.
export const casesThisYear = (c) => Math.round(c.expected / PRICING.perCase);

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

// The same customer always gets the same cases, the most valuable first.
export function casesOf(c) {
  if (made.has(c.company)) return made.get(c.company);
  const r = rng(`cases-${c.company}`);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const weighted = (list) => {
    let x = r() * list.reduce((s, t) => s + t[1], 0);
    return list.find((t) => (x -= t[1]) < 0) || list[0];
  };
  const count = casesThisYear(c);
  const cases = [];
  let number = 1000 + Math.floor(r() * 4000);
  for (let i = 0; i < count; i++) {
    const [type, , typical, stories] = weighted(TYPES);
    number += 1 + Math.floor(r() * 9);
    cases.push({ id: `Case ${number}`, type, about: pick(stories), stage: weighted(STAGES)[0], value: Math.round(typical * Math.exp((r() - 0.5) * 1.6)) * 1000, revenue: PRICING.perCase });
  }
  cases.sort((a, b) => b.value - a.value);
  made.set(c.company, cases);
  return cases;
}

// The same cases by type, the one that brings in the most first.
export function caseTypesOf(c) {
  const types = new Map();
  for (const x of casesOf(c)) types.set(x.type, [...(types.get(x.type) || []), x]);
  return [...types].map(([type, list]) => ({
    type, count: list.length,
    revenue: list.reduce((s, x) => s + x.revenue, 0),
    value: list.reduce((s, x) => s + x.value, 0) / list.length,
  })).sort((a, b) => b.revenue - a.revenue);
}
