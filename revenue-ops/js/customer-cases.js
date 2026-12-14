// The personal injury cases behind each customer's revenue, shown in the company panel.
// SAMPLE DATA: made-up cases with only a number, never a client's name.
// Finch earns the same flat fee on each one, so a customer's cases for the year times that fee come to
// its expected revenue.

import { rng } from '../../js/rng.js';
import { PRICING } from './assumptions.js';

// How many cases a customer's expected revenue stands for.
export const casesThisYear = (c) => Math.round(c.expected / PRICING.perCase);

// The same stages as the pivot table on Activity Mapping, as common as they are there.
const STAGES = [['Intake', 26], ['Medical records request', 42], ['Demand', 5], ['Carrier requests', 6], ['Negotiations', 2], ['Signed release requested', 20]];

// Type of case, how common it is (about the same as on Activity Mapping), a typical value in
// thousands, and what happened. The values average about the same as there too.
const TYPES = [
  ['Car accident', 257, 51, ['Rear-ended at a red light. Neck and back injuries.', 'Hit by a driver who ran a stop sign. Broken collarbone.', 'Multi-car pileup on a highway. Herniated disc and lost wages.']],
  ['Truck accident', 67, 127, ['Pickup struck by an 18-wheeler that changed lanes. Spinal injury.', 'Delivery truck lost its brakes on a hill. Several fractures.', 'Semi-truck jackknifed in the rain. Traumatic brain injury.']],
  ['Motorcycle accident', 39, 53, ['Rider hit by a car turning left. Shoulder reconstruction.', 'Rider forced off the road by a merging car. Broken leg.']],
  ['Pedestrian accident', 70, 46, ['Struck in a marked crosswalk by a turning van. Broken hip.', 'Hit while crossing at night. Concussion and knee surgery.']],
  ['Rideshare accident', 38, 38, ['Passenger hurt when the rideshare driver ran a light. Whiplash.', 'Rideshare car hit from the side. Fractured ribs.']],
  ['Slip and fall', 104, 71, ['Fell on an unmarked wet floor in a grocery store. Fractured wrist.', 'Tripped on a broken stair in an apartment building. Torn ligament.']],
  ['Construction accident', 58, 45, ['Fell from scaffolding with no guardrail. Two spinal surgeries.', 'Struck by a falling beam on a job site. Crushed foot.']],
  ['Medical malpractice', 65, 183, ['Infection missed after surgery. Long hospital stay.', 'Delayed diagnosis of a stroke. Permanent loss of movement.']],
  ['Defective product', 57, 148, ['Battery caught fire while charging. Second-degree burns.', 'Power tool guard failed. Partial loss of a finger.']],
  ['Dog bite', 22, 60, ['Bitten by a neighbor’s dog. Scarring on the arm.', 'Attacked by an unleashed dog in a park. Nerve damage in the hand.']],
  ['Nursing home neglect', 56, 116, ['Resident developed severe bedsores. Hospital care needed.', 'Resident fell after staff missed safety checks. Broken hip.']],
  ['Wrongful death', 20, 399, ['Fatal crash caused by a speeding driver. Claim brought by the family.', 'Fatal fall at a work site. Claim brought by the family.']],
  ['Catastrophic injury', 90, 222, ['Brain injury after a fall from a height. Long-term care needed.', 'Explosion at a warehouse. Severe burns.', 'Spinal cord injury on a fishing boat.']],
  ['Abuse or assault', 120, 114, ['Attacked in a parking garage with no security. Broken jaw.', 'Hurt by staff at a residential program.']],
  ['Mass tort', 66, 89, ['Harmed by a prescription drug that was later recalled.', 'Illness after years of contaminated drinking water.']],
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
