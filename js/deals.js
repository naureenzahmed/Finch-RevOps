import { ACCOUNTS, TODAY, committee } from './data.js';
import { STATUSES, SIGNED, ODDS, statusOf } from './accountStatus.js';
import { companies } from './salesPivot.js';
import { rng } from './rng.js';
import { FIRST_YEAR_SHARE, PRICING, REFERRAL, casesFor } from '../revenue-ops/js/assumptions.js';

// Every law firm with a status on Accounts is a deal, so Weekly Pipeline, Accounts and Performance agree.

export const OPEN_STATUSES = STATUSES.filter((s) => s !== SIGNED);

// What we would earn in a firm's first year: the flat fee on the home page for each case it sends us. New
// clients start with part of their cases. A referral partner only sends the ones it can't take, and the
// partner firm that takes those pays the fee.
const ourCases = (account, firm) => Math.max(1, Math.round(casesFor(firm.revenue) * (account.offering === 'referral' ? REFERRAL.sends : FIRST_YEAR_SHARE)));
export const yearlyPrice = (account, firm) => ourCases(account, firm) * PRICING.perCase;

// "This week" is today and the six days before it.
export const WEEK = 7;
export const daysBack = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() - n); return d; };

// A deal is at risk when any of these is true.
export const STUCK_DAYS = 30;
const LATE = new Set(OPEN_STATUSES.slice(OPEN_STATUSES.indexOf('Pricing meeting')));
const noDecisionMaker = (a) => committee(a).find((r) => r.key === 'dm').state === 'gap';
const risksOf = (a, status, days) => [
  days > STUCK_DAYS && 'Stuck in stage',
  a.kind === 'quiet' && 'Went quiet',
  LATE.has(status) && noDecisionMaker(a) && 'No decision maker',
].filter(Boolean);

// SAMPLE DATA: how many days ago a deal reached its stage, and the stage it came from.
// About one in six moved this week, and now and then one moves back.
function sampleMove(a, status) {
  // Signed contract keeps its old name here, so the made up dates stay the same.
  const r = rng(`deal-${a.name}-${status === SIGNED ? 'Sale' : status}`);
  const recent = r() < 0.18;
  const days = recent ? Math.floor(r() * WEEK) : WEEK + Math.floor(r() ** 2.5 * 45);
  const at = STATUSES.indexOf(status);
  const back = status !== SIGNED && at > 0 && r() < 0.15;
  return { days, from: back ? STATUSES[at + 1] : STATUSES[at - 1] || null };
}

// mem is what this browser remembers. A status picked on Accounts counts as a move made today.
export function allDeals(mem) {
  const firms = companies();
  return ACCOUNTS.flatMap((a, i) => {
    const status = statusOf(a, mem);
    const was = statusOf(a, {});
    if (!status && !was) return [];
    const picked = status !== was;
    const { days, from } = picked ? { days: 0, from: was || null } : sampleMove(a, status);
    const value = Math.round(yearlyPrice(a, firms[i]));
    const open = OPEN_STATUSES.includes(status);
    return [{ a, status, from, days, picked, open, value, expected: status ? Math.round(value * ODDS[status]) : 0, risks: open ? risksOf(a, status, days) : [] }];
  });
}

// What kind of move it was: new, forward, back, won, or out when its status was taken away.
export function moveOf(d) {
  if (!d.status) return 'out';
  if (d.status === SIGNED) return 'won';
  if (!d.from) return 'new';
  return STATUSES.indexOf(d.status) > STATUSES.indexOf(d.from) ? 'forward' : 'back';
}

export const movedThisWeek = (deals) => deals.filter((d) => d.days < WEEK);

// What the open deals were worth a week ago, times their chance of signing then.
export const expectedLastWeek = (deals) => deals.reduce((sum, d) => {
  const then = d.days < WEEK ? d.from : d.status;
  return sum + (OPEN_STATUSES.includes(then) ? Math.round(d.value * ODDS[then]) : 0);
}, 0);
