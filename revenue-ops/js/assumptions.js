// Assumptions on the home page, with the software stack. Each entry is one box; add more to ASSUMPTIONS to grow the list.

import { birdIcon } from '../../js/switcher.js';

// Pricing: we take a share of the law firm's contingency fee, covering
// intake, case management and medical records together.
export const PRICING = {
  share: 0.05,                                   // 5% of the contingency fee
  includes: ['Intake', 'Case management', 'Medical records'],
  example: { settlement: 100000, contingency: 1 / 3 }, // typical PI fee: one third
};

// SaaS pricing: a subscription per user for the Demand engine in the app,
// which includes treatment histories and client histories.
export const SAAS = {
  perUserMonthly: 200,
  includes: ['Demand engine', 'Treatment histories', 'Client histories'],
  example: { users: 40 },
};

// Software currently in the Finch stack, and what each is for.
const STACK = [
  { name: 'HubSpot', use: 'CRM and email sequencing' },
  { name: 'HeyReach', use: 'LinkedIn messaging' },
  { name: 'LinkedIn' },
  { name: 'Nooks', use: 'Online calling and AI dialer' },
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
const pct = (v) => `${+(v * 100).toFixed(1)}%`;

function pricingBox(n) {
  const { share, includes, example } = PRICING;
  const fee = example.settlement * example.contingency;
  const ours = fee * share;
  return `
    <article class="as-box">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>Pricing model</h3>
      </header>
      <p class="as-lead">Percentage of the contingency fee</p>
      <p class="as-big">${pct(share)} <span>of the firm’s contingency fee</span></p>

      <div class="as-includes">
        <span class="as-label">Covers, as one bundle</span>
        <ul>${includes.map((i) => `<li>${i}</li>`).join('')}</ul>
      </div>

      <div class="as-example">
        <span class="as-label">Example</span>
        <dl>
          <div><dt>Case settles for</dt><dd>${money(example.settlement)}</dd></div>
          <div><dt>Firm’s contingency fee (${pct(example.contingency).replace('33.3%', '33⅓%')})</dt><dd>${money(fee)}</dd></div>
          <div class="as-total"><dt>Our ${pct(share)}</dt><dd>${money(ours)}</dd></div>
        </dl>
      </div>
    </article>`;
}

function saasBox(n) {
  const { perUserMonthly, includes, example } = SAAS;
  const monthly = perUserMonthly * example.users;
  return `
    <article class="as-box">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>SaaS fee pricing</h3>
      </header>
      <p class="as-lead">Demand engine subscription</p>
      <p class="as-big">${money(perUserMonthly)} <span>per user, per month</span></p>

      <div class="as-includes">
        <span class="as-label">Includes the following in the app</span>
        <ul>${includes.map((i) => `<li>${i}</li>`).join('')}</ul>
      </div>

      <div class="as-example">
        <span class="as-label">Example</span>
        <dl>
          <div><dt>Firm with</dt><dd>${example.users} users</dd></div>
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
        <h3>Software currently in the Finch stack</h3>
      </header>
      <ul class="as-stack">${STACK.map((s) => `<li><b>${s.name}</b>${s.use || ''}</li>`).join('')}</ul>
    </article>`;
}

function salesBox(n) {
  return `
    <article class="as-box as-wide">
      <header class="as-head">
        <span class="as-num">${n}</span>
        <h3>Our sales process</h3>
      </header>
      <ol class="as-stack as-steps">${SALES_PROCESS.map((s) => `<li><b>${s.name}</b>${s.what}</li>`).join('')}</ol>
    </article>`;
}

const ASSUMPTIONS = [pricingBox, saasBox, stackBox, salesBox];

export function assumptionsView() {
  return `
    <section class="card as-card" aria-labelledby="as-title">
      <div class="card-head">
        ${birdIcon('taking-notes')}
        <div>
          <h2 id="as-title">Assumptions</h2>
          <p class="sub">What the revenue numbers are based on</p>
          <p class="hypo">* These numbers are hypothetical.</p>
          <p class="hypo">* All numbers are fake.</p>
          <p class="hypo">* All prospects, users, and cases are anonymized.</p>
          <p class="hypo">* The responsibilities assigned in this project are hypothetical and based on job titles.</p>
          <p class="hypo">* Our current outbound strategy is mass outbound.</p>
        </div>
      </div>
      <div class="as-list">${ASSUMPTIONS.map((box, i) => box(i + 1)).join('')}</div>
    </section>`;
}
