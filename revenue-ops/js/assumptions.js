// Assumptions on the home page, with the software stack. Each entry is one box; add more to ASSUMPTIONS to grow the list.

import { birdIcon } from '../../js/sideMenu.js';

// Pricing: a flat fee for each case, whichever offering the firm uses. It is the only thing we charge for.
// Finch is not a law firm, so it never takes a share of legal fees.
export const PRICING = {
  perCase: 1000,
  includes: ['Intake', 'Case management', 'Medical records', 'Demand engine', 'Treatment histories', 'Client histories'],
  example: { casesPerMonth: 20 },
};

// A typical case, used to work out how many cases a firm's revenue stands for, and in the referral example.
export const TYPICAL_CASE = { settlement: 100000, contingency: 1 / 3 };

// About how many cases a firm settles in a year, from its revenue and the fee on a typical case.
export const casesFor = (revenue) => Math.max(1, Math.round(revenue / (TYPICAL_CASE.settlement * TYPICAL_CASE.contingency)));

// How much of its work a new client sends us in its first year. Our clients on Forecasting & Client Management
// send between about 25% and 75% of their cases, so a deal is counted at the low end. SAMPLE DATA.
export const FIRST_YEAR_SHARE = 0.25;

// Referrals: a law firm sends a case to a Finch partner firm, and the two of them divide the attorney fee.
// The shares are the ones on finchlegal.com/referrals. The partner firm pays us our usual fee per case.
export const REFERRAL = {
  split: { signed: 0.5, unsigned: 0.4, litigation: 1 / 3 },
  sends: 0.2, // SAMPLE DATA: the part of its cases that a referral partner would send us in a year
};

// Software currently in the Finch stack, and what each is for.
const STACK = [
  { name: 'HubSpot', use: 'CRM and email sequencing' },
  { name: 'HeyReach', use: 'LinkedIn messaging' },
  { name: 'LinkedIn' },
  { name: 'Nooks', use: 'Online calling and AI dialer' },
  { name: 'Sybill', use: 'Sales call notes and follow-ups' },
  { name: 'Granola', use: 'Meeting notes' },
  { name: 'Claude', use: 'AI workspace' },
  { name: 'Clay', use: 'Lead data enrichment' },
];

// The sales process, in order, also shown on Weekly Pipeline. There is one step for each status in
// js/accountStatus.js, in the same order.
export const SALES_PROCESS = [
  { name: 'Discovery meeting', what: 'Understand the prospect’s needs and show the product features.' },
  { name: 'Security meeting', what: 'Understand how Finch would be integrated into the firm and how information will be stored.' },
  { name: 'Pricing meeting', what: 'Discuss what they would like Finch for and the pricing model.' },
  { name: 'Contract review', what: 'The firm reviews the contract.' },
  { name: 'Negotiations', what: 'Agree on the final terms.' },
  { name: 'Signed contract and onboarding', what: 'The contract is signed, the deal is closed won, and we onboard the firm.' },
];

const money = (v) => '$' + Math.round(v).toLocaleString('en-US');

// What to know about every number on the site.
const BASIS = [
  'These numbers are hypothetical.',
  'All numbers are fake.',
  'All prospects, users, and cases are anonymized.',
  'The responsibilities assigned in this project are hypothetical and based on job titles.',
  'Our current outbound strategy is mass outbound.',
];

function basisBox(n) {
  return `
    <article class="as-box as-wide">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>What the Revenue Numbers Are Based On</h3>
      </header>
      <ul class="as-stack">${BASIS.map((b) => `<li>${b}</li>`).join('')}</ul>
    </article>`;
}

function pricingBox(n) {
  const { perCase, includes, example } = PRICING;
  const monthly = perCase * example.casesPerMonth;
  return `
    <article class="as-box as-wide as-price">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>Pricing Model</h3>
      </header>
      <p class="as-lead">The same flat fee for every offering, whatever the case is worth. It is all we charge for.</p>
      <p class="as-big">${money(perCase)} <span>per case</span></p>

      <div class="as-includes">
        <span class="as-label">Covers, as one bundle</span>
        <ul>${includes.map((i) => `<li>${i}</li>`).join('')}</ul>
      </div>

      <div class="as-example">
        <span class="as-label">Example</span>
        <dl>
          <div><dt>Firm with</dt><dd>${example.casesPerMonth} new cases a month</dd></div>
          <div><dt>Per month</dt><dd>${money(monthly)}</dd></div>
          <div class="as-total"><dt>Per year</dt><dd>${money(monthly * 12)}</dd></div>
        </dl>
      </div>
    </article>`;
}

function stackBox(n) {
  return `
    <article class="as-box as-wide">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>Software Currently in the Finch Stack</h3>
      </header>
      <ul class="as-stack">${STACK.map((s) => `<li><b>${s.name}</b>${s.use || ''}</li>`).join('')}</ul>
    </article>`;
}

function salesBox(n) {
  return `
    <article class="as-box as-wide">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>Our Sales Process</h3>
      </header>
      <ol class="as-stack as-steps">${SALES_PROCESS.map((s) => `<li><b>${s.name}</b>${s.what}</li>`).join('')}</ol>
    </article>`;
}

// What the referring firm keeps, also shown on Referral Tracking.
export const SPLIT_ROWS = [
  { key: 'signed', name: 'Signed client, settled before litigation', keeps: `Up to ${REFERRAL.split.signed * 100}%` },
  { key: 'unsigned', name: 'Unsigned lead, settled before litigation', keeps: `Up to ${REFERRAL.split.unsigned * 100}%` },
  { key: 'litigation', name: 'Case that goes to litigation', keeps: 'One third' },
];

function referralBox(n) {
  return `
    <article class="as-box as-wide">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>Referral Split</h3>
      </header>
      <p class="as-lead">A law firm can refer a case to a Finch partner firm and keep part of the attorney fee. Finch does not take any part of that fee. The partner firm pays us the same ${money(PRICING.perCase)} per case.</p>
      <ul class="as-stack as-split">${SPLIT_ROWS.map((s) => `<li><b>${s.keeps} of the fee</b>${s.name}</li>`).join('')}</ul>
    </article>`;
}

const ASSUMPTIONS = [basisBox, pricingBox, stackBox, salesBox, referralBox];

export function assumptionsView() {
  return `
    <section class="card as-card" aria-labelledby="as-title">
      <div class="card-head">
        ${birdIcon('taking-notes')}
        <div>
          <h2 id="as-title">Assumptions</h2>
        </div>
      </div>
      <div class="as-list">${ASSUMPTIONS.map((box, i) => box(i + 1)).join('')}</div>
    </section>`;
}
