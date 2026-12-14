import { ACCOUNTS, REPS, TODAY, isoDate } from './data.js';
import { dayNumber } from './period.js';
import { rng } from './rng.js';

// Everything done at each account and how much it looked at us, with the day it happened. The Analysis Table
// and GTM team activity on Performance count from here, and so does Enrichment and Sequencing.
// SAMPLE DATA: all of it is made up, apart from each account's GTM lead.

// How likely an account was worked at all.
const WORKED = { Unaware: 0.4, Aware: 0.75, Engaged: 0.9, Hot: 1 };
// Each GTM lead leans on a different channel: the chance of [calling, emailing, using LinkedIn].
const STYLE = [[0.75, 0.5, 0.35], [0.4, 0.8, 0.4], [0.35, 0.45, 0.8], [0.6, 0.6, 0.55], [0.5, 0.35, 0.7], [0.7, 0.75, 0], [0.45, 0.7, 0.5]];

// The sample activity starts here, and every account has some for each 30 days since.
export const FIRST = '2025-01-01';
export const LAST = isoDate(TODAY);
const BLOCK = 30;

// How much each account looks at us, and when that made it an MQL and then an SQL.
// Visits in the last 30 days are the ones the Priority Lead List shows.
const CURIOUS = { Unaware: 0.12, Aware: 0.4, Engaged: 0.65, Hot: 0.8 };
function interest(a, first, last) {
  const events = [];
  for (let b = 0; b * BLOCK <= last - first; b++) {
    const r = rng(`interest-${a.name}-${b}`);
    const newest = last - b * BLOCK;
    const curious = CURIOUS[a.stage] * (1 - b * 0.015);
    const some = (chance, most) => { const on = r() < chance; const n = 1 + Math.floor(r() ** 2 * most); return on ? n : 0; };
    const older = some(curious, 7);
    const n = { visits: b ? older : a.visits || 0, searches: some(curious * 0.5, 3), social: some(curious * 0.6, 3) };
    const latest = !b && n.visits ? dayNumber(isoDate(a.lastVisit)) : newest;
    const found = [];
    for (const what of Object.keys(n)) {
      for (let i = 0; i < n[what]; i++) {
        const top = what === 'visits' ? latest : newest;
        const oldest = newest - BLOCK + 1;
        found.push({ what, day: what === 'visits' && !b && !i ? top : top - Math.floor(r() * (top - oldest + 1)) });
      }
    }
    const score = n.visits * 0.08 + n.searches * 0.15 + n.social * 0.1;
    const qualifies = r() < 1 - Math.exp(-score);
    const day = found.length ? found[Math.floor(r() * found.length)].day : 0;
    const accepted = r() < 0.4;
    const later = day + 2 + Math.floor(r() * 10);
    if (qualifies && found.length) {
      found.push({ what: 'mql', day });
      if (accepted && later <= last) found.push({ what: 'sql', day: later });
    }
    events.push(...found.filter((e) => e.day >= first));
  }
  return events;
}

// Everything done at each account, with the day it happened.
let made;
export function history() {
  if (made) return made;
  const first = dayNumber(FIRST);
  const last = dayNumber(LAST);
  made = ACCOUNTS.map((a) => {
    const [calls, emails, linkedin] = STYLE[REPS.indexOf(a.owner)];
    const events = [];
    for (let b = 0; b * BLOCK <= last - first; b++) {
      const r = rng(`performance-${a.name}${b ? `-${b}` : ''}`);
      // A little less was going on the further back you look.
      const worked = r() < WORKED[a.stage] * (1 - b * 0.015);
      const some = (chance, most) => { const on = r() < chance; const n = 1 + Math.floor(r() ** 2 * most); return worked && on ? n : 0; };
      const dials = some(calls, 8);
      const n = { dials, emails: some(emails, 4), linkedin: some(linkedin, 3) };
      const answered = Math.round(dials * r() * 0.6);
      for (const what of Object.keys(n)) {
        for (let i = 0; i < n[what]; i++) {
          const day = last - b * BLOCK - Math.floor(r() * BLOCK);
          if (day < first) continue;
          events.push({ what, day });
          if (what === 'dials' && i < answered) events.push({ what: 'coldCalls', day });
        }
      }
    }
    return { account: a, lead: a.owner, stage: a.stage, events: [...events, ...interest(a, first, last)] };
  });
  return made;
}

// The day each email sequence was started, for every GTM lead.
let started;
export function emailsStarted() {
  if (started) return started;
  started = new Map(REPS.map((rep) => [rep, []]));
  for (const { lead, events } of history()) for (const e of events) if (e.what === 'emails') started.get(lead).push(e.day);
  return started;
}
