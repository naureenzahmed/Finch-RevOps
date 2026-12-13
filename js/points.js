import { rng } from './rng.js';

// How a company earns its points. The Priority Lead List shows this when its points are clicked.
export const SCORING = [
  { key: 'email', each: 5, label: 'Answering a direct message by email' },
  { key: 'linkedin', each: 3, label: 'Answering a direct message on LinkedIn' },
  { key: 'page', each: 3, label: 'Interacting with the landing page for over 10 seconds' },
  { key: 'social', each: 2, label: 'Interacting with social media content' },
];

// Totals are sample data, so this works out how many of each action add up to one exactly.
// It sticks to what the card says: no more landing page time than visits, and no answered
// messages where nobody has reached out. The same company always gets the same answer.
export function pointsFor(a, total) {
  const cold = a.kind === 'cold';
  const maxPage = a.kind === 'intent' ? Math.min(a.visits, 4) : 4;
  const options = [];
  for (let email = 0; email <= (cold ? 0 : 4); email += 1) {
    for (let linkedin = 0; linkedin <= (cold ? 0 : 4); linkedin += 1) {
      for (let page = 0; page <= maxPage; page += 1) {
        const left = total - email * 5 - linkedin * 3 - page * 3;
        if (left >= 0 && left % 2 === 0 && left <= 8) options.push({ email, linkedin, page, social: left / 2 });
      }
    }
  }
  // Prefer a mix that includes the visits and email replies the card mentions.
  const fit = (o) => (a.visits && o.page ? 2 : 0) + (a.activity?.what === 'Replied to an email' && o.email ? 2 : 0)
    + SCORING.filter((s) => o[s.key]).length * 0.5;
  const best = Math.max(...options.map(fit));
  const top = options.filter((o) => fit(o) === best);
  return top[Math.floor(rng(`points-${a.name}`)() * top.length)];
}
