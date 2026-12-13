// The pop-up behind Expected revenue in the Customers table: how much comes from each kind of pricing.
// The SaaS fee is the price per user times current users, and the rest is our share of contingency fees.
import { PRICING, SAAS } from './assumptions.js';
import { openPopup } from './popup.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const pct = (v) => `${(v * 100).toFixed(1)}%`;

export function openExpected(c) {
  const saas = SAAS.perUserMonthly * c.currentUsers;
  const contingency = c.expected - saas;
  const row = (name, how, v) => `
    <tr><td><b>${name}</b><span class="sub-val">${how}</span></td><td class="num">${money(v)}</td><td class="num">${pct(v / c.expected)}</td></tr>`;
  openPopup({
    title: esc(c.company),
    sub: `${money(c.expected)} expected revenue`,
    body: `
      <table class="us-table">
        <thead><tr><th scope="col">Where it comes from</th><th scope="col" class="num">Amount</th><th scope="col" class="num">Share</th></tr></thead>
        <tbody>
          ${row('Pricing model', `${PRICING.share * 100}% of the firm’s contingency fees`, contingency)}
          ${row('SaaS fee pricing', `${money(SAAS.perUserMonthly)} × ${c.currentUsers} current users`, saas)}
        </tbody>
        <tfoot><tr><td>Total</td><td class="num">${money(c.expected)}</td><td class="num">100%</td></tr></tfoot>
      </table>`,
    note: 'Sample data.',
  });
}
