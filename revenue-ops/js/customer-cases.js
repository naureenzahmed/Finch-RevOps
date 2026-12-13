// The personal injury cases behind each customer's revenue, shown in the company panel.
// SAMPLE DATA: made-up cases with only a number, never a client's name.
// Finch earns its share of the firm's contingency fee on each one, so all of a customer's
// cases together come to the "Pricing model" part of its expected revenue.

import { rng } from '../../js/rng.js';
import { PRICING, SAAS } from './assumptions.js';
import { usersOf } from './company-users.js';

const PER_DOLLAR = PRICING.share * PRICING.example.contingency; // what Finch earns on each dollar of case value
const PEOPLE_PER_CASE = 8; // about how many of the firm's users work on the same case

// Every case stays in pre-litigation, so none of the stages come after a lawsuit is filed.
const STAGES = [['Treating', 5], ['Records and bills', 3], ['Demand sent', 4], ['Negotiation', 7], ['Settled', 3]];

// Type of case, how common it is, a typical value, and what happened.
const TYPES = [
  ['Car accident', 12, 220, ['Rear-ended at a red light; neck and back injuries.', 'Hit by a driver who ran a stop sign; broken collarbone.', 'Multi-car pileup on a highway; herniated disc and lost wages.']],
  ['Truck accident', 5, 1500, ['Pickup struck by an 18-wheeler that changed lanes; spinal injury.', 'Delivery truck lost its brakes on a hill; several fractures.', 'Semi-truck jackknifed in the rain; traumatic brain injury.']],
  ['Motorcycle accident', 5, 620, ['Rider hit by a car turning left; shoulder reconstruction.', 'Rider forced off the road by a merging car; broken leg.']],
  ['Pedestrian accident', 5, 540, ['Struck in a marked crosswalk by a turning van; broken hip.', 'Hit while crossing at night; concussion and knee surgery.']],
  ['Rideshare accident', 5, 260, ['Passenger hurt when the rideshare driver ran a light; whiplash.', 'Rideshare car hit from the side; fractured ribs.']],
  ['Slip and fall', 8, 170, ['Fell on an unmarked wet floor in a grocery store; fractured wrist.', 'Tripped on a broken stair in an apartment building; torn ligament.']],
  ['Construction accident', 4, 1250, ['Fell from scaffolding with no guardrail; two spinal surgeries.', 'Struck by a falling beam on a job site; crushed foot.']],
  ['Medical malpractice', 3, 1700, ['Infection missed after surgery; long hospital stay.', 'Delayed diagnosis of a stroke; permanent loss of movement.']],
  ['Defective product', 3, 780, ['Battery caught fire while charging; second-degree burns.', 'Power tool guard failed; partial loss of a finger.']],
  ['Dog bite', 4, 95, ['Bitten by a neighbor’s dog; scarring on the arm.', 'Attacked by an unleashed dog in a park; nerve damage in the hand.']],
  ['Nursing home neglect', 2, 690, ['Resident developed severe bedsores; hospital care needed.', 'Resident fell after staff missed safety checks; broken hip.']],
  ['Wrongful death', 2, 2900, ['Fatal crash caused by a speeding driver; claim brought by the family.', 'Fatal fall at a work site; claim brought by the family.']],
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
