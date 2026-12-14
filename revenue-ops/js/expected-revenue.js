// The pop-up behind Expected revenue in the Customers table: the flat fee on each case, by type of case.
import { PRICING } from './assumptions.js';
import { casesThisYear, caseTypesOf } from './customer-cases.js';
import { openPopup } from './popup.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const num = (v) => v.toLocaleString('en-US');
const pct = (v) => `${(v * 100).toFixed(1)}%`;

export function openExpected(c) {
  openPopup({
    title: esc(c.company),
    sub: `${money(c.expected)} expected revenue: ${money(PRICING.perCase)} × ${num(casesThisYear(c))} cases this year`,
    body: `
      <table class="us-table">
        <thead><tr><th scope="col">Type of case</th><th scope="col" class="num">Cases</th><th scope="col" class="num">Amount</th><th scope="col" class="num">Share</th></tr></thead>
        <tbody>
          ${caseTypesOf(c).map((t) => `<tr><td>${esc(t.type)}</td><td class="num">${num(t.count)}</td><td class="num">${money(t.revenue)}</td><td class="num">${pct(t.revenue / c.expected)}</td></tr>`).join('')}
        </tbody>
        <tfoot><tr><td>Total</td><td class="num">${num(casesThisYear(c))}</td><td class="num">${money(c.expected)}</td><td class="num">100%</td></tr></tfoot>
      </table>`,
    note: 'Sample data.',
  });
}
