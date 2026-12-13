import { rng } from './rng.js';

// Made-up people for the sample data: a first name and only a last initial.
export const FIRST_NAMES = ['Alex', 'Avery', 'Blake', 'Cameron', 'Casey', 'Dana', 'Drew', 'Elliot', 'Emerson', 'Finley', 'Harper', 'Hayden', 'Jamie', 'Jordan', 'Kendall', 'Logan', 'Morgan', 'Parker', 'Quinn', 'Reese', 'Riley', 'Robin', 'Rowan', 'Sam', 'Skyler', 'Taylor'];
export const INITIALS = 'ABCDEFGHJKLMNPRSTVW';

// The same key always gets the same name.
export function anonName(key) {
  const r = rng(`name-${key}`);
  return `${FIRST_NAMES[Math.floor(r() * FIRST_NAMES.length)]} ${INITIALS[Math.floor(r() * INITIALS.length)]}.`;
}
