import { rng } from './rng.js';

// Where each account is in the sales process, shown on the Accounts page. Earliest step first.
export const SIGNED = 'Signed contract';
export const STATUSES = ['Discovery meeting', 'Security meeting', 'Pricing meeting', 'Contract review', 'Negotiations', SIGNED];

// SAMPLE DATA: how likely an account at each stage is to be at each step. What is left has no status yet.
const CHANCE = {
  Hot: [0.1, 0.2, 0.25, 0.2, 0.15, 0.1],
  Engaged: [0.35, 0.2, 0.15, 0.05, 0.05, 0],
  Aware: [0.2, 0.05, 0, 0, 0, 0],
  Unaware: [],
};

// SAMPLE DATA: the chance that an account at each step ends in a signed contract.
export const ODDS = { 'Discovery meeting': 0.1, 'Security meeting': 0.25, 'Pricing meeting': 0.4, 'Contract review': 0.6, Negotiations: 0.8, [SIGNED]: 1 };

// The status picked on the page, kept in this browser, or the sample one. Empty when there is none.
export function statusOf(a, mem) {
  const picked = mem.status?.[a.id];
  if (picked !== undefined) return picked === 'Sale' ? SIGNED : picked; // its name before
  let x = rng(`status-${a.name}`)();
  return STATUSES[CHANCE[a.stage].findIndex((c) => (x -= c) < 0)] || '';
}
