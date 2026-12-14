// Referral Tracking: cases that law firms referred to a Finch partner firm, from the day they were sent to a
// settlement or litigation. The two firms divide the attorney fee, and Finch earns its flat fee per signed case.
// SAMPLE DATA: every case is made up. The referring firms are some of the customers on Forecasting & Client
// Management, sending cases they can't take themselves. The split is the one on the home page.

import { rng } from '../../js/rng.js';
import { downloadCsv } from '../../js/shared.js';
import { companyLink } from '../../js/companyPanel.js';
import { PRICING, REFERRAL, SPLIT_ROWS, TYPICAL_CASE } from './assumptions.js';

// Who refers, and how often compared to the others.
const FIRMS = [['Northwind Injury Law', 9], ['Cedar & Pine Trial Lawyers', 7], ['Saltmarsh Law Group', 6], ['Lumen Injury Law', 5], ['Redwood Injury Lawyers', 4], ['Tidewater Injury Law', 4], ['Vantage Point Legal', 3], ['Orbital Accident Attorneys', 2]];
// States where the partner firms work today, and the kinds of case they mostly take with a typical value.
const STATES = [['Texas', 8], ['California', 7], ['Florida', 7], ['Georgia', 5], ['New York', 5], ['New Jersey', 3], ['Pennsylvania', 3], ['Arizona', 3], ['Michigan', 2], ['Colorado', 2]];
const TYPES = [['Motor vehicle', 12, 90000], ['Slip and fall', 5, 70000], ['Dog bite', 2, 45000], ['Catastrophic injury', 1, 600000]];
const CASES = 180;
const DAYS = 365;

const KINDS = { signed: 'Signed client', unsigned: 'Unsigned lead' };
const WAITING = 'Waiting for an answer';
const DECLINED = 'Not accepted';
const CHASING = 'Accepted, not signed yet';
const LOST = 'Did not sign';
const WORKING = 'Being worked on';
const SETTLED = 'Settled before litigation';
const LITIGATION = 'Went to litigation';

const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };

let made;
function referrals() {
  if (made) return made;
  const weighted = (r, list) => { let x = r() * list.reduce((s, t) => s + t[1], 0); return list.find((t) => (x -= t[1]) < 0) || list[0]; };
  made = Array.from({ length: CASES }, (_, i) => {
    const r = rng(`referral-${i}`);
    const [firm] = weighted(r, FIRMS);
    const [state] = weighted(r, STATES);
    const [type, , typical] = weighted(r, TYPES);
    const kind = r() < 0.6 ? 'signed' : 'unsigned';
    const age = Math.floor(r() ** 1.2 * DAYS); // a few more lately
    const accepts = r() < 0.8;
    const signs = r() < (kind === 'signed' ? 0.97 : 0.85);
    const ends = 130 + Math.floor(r() * 170); // days until the case settles or goes to litigation
    const litigates = r() < 0.2;
    const settlement = Math.round((typical * Math.exp((r() - 0.5) * 1.4)) / 1000) * 1000;
    const status = age < 2 ? WAITING : !accepts ? DECLINED : age < 8 && kind === 'unsigned' ? CHASING : !signs ? LOST
      : age < ends ? WORKING : litigates ? LITIGATION : SETTLED;
    const accepted = ![WAITING, DECLINED].includes(status);
    const signed = [WORKING, SETTLED, LITIGATION].includes(status);
    const sent = today();
    sent.setDate(sent.getDate() - age);
    return {
      firm, state, type, kind, age, sent, status, accepted, signed,
      settlement: status === SETTLED ? settlement : null,
      paid: status === SETTLED ? Math.round(settlement * TYPICAL_CASE.contingency * REFERRAL.split[kind]) : 0,
      ours: signed ? PRICING.perCase : 0,
    };
  }).sort((a, b) => a.age - b.age).map((c, i, all) => ({ id: `Referral ${all.length - i}`, ...c }));
  return made;
}

const PAGE = 15;
const ui = { firm: '', state: '', shown: PAGE };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v) => v.toLocaleString('en-US');
const money = (v) => '$' + num(Math.round(v));
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : 'N/A');
const day = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const count = (list, of) => list.filter(of).length;
const sum = (list, key) => list.reduce((s, c) => s + c[key], 0);
const is = (status) => (c) => c.status === status;

const listed = () => referrals().filter((c) => (!ui.firm || c.firm === ui.firm) && (!ui.state || c.state === ui.state));

const COLUMNS = [
  ['Sent', (l) => num(l.length)],
  ['Accepted', (l) => num(count(l, (c) => c.accepted))],
  ['Signed', (l) => num(count(l, (c) => c.signed))],
  ['Settled', (l) => num(count(l, is(SETTLED)))],
  ['Litigation', (l) => num(count(l, is(LITIGATION)))],
  ['Paid to referring firms', (l) => money(sum(l, 'paid'))],
  ['Our fees', (l) => money(sum(l, 'ours'))],
];

function breakdown(list, key, title, show) {
  const groups = [...new Set(list.map((c) => c[key]))].map((name) => [name, list.filter((c) => c[key] === name)])
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  return `
    <div class="table-scroll"><table class="cust-table rf-table">
      <thead><tr><th class="text">${title}</th>${COLUMNS.map(([c]) => `<th class="num">${c}</th>`).join('')}</tr></thead>
      <tbody>${groups.map(([name, l]) => `<tr><td class="text company">${show(name)}</td>${COLUMNS.map(([, of]) => `<td class="num">${of(l)}</td>`).join('')}</tr>`).join('') || `<tr><td class="text" colspan="${COLUMNS.length + 1}">No referrals match these filters.</td></tr>`}</tbody>
      <tfoot><tr><td class="text">Total</td>${COLUMNS.map(([, of]) => `<td class="num">${of(list)}</td>`).join('')}</tr></tfoot>
    </table></div>`;
}

function bodyHtml() {
  const all = referrals();
  const list = listed();
  const accepted = count(list, (c) => c.accepted);
  const signed = count(list, (c) => c.signed);
  const settled = count(list, is(SETTLED));
  const litigation = count(list, is(LITIGATION));
  const working = count(list, is(WORKING));
  const select = (key, label, values) => `
    <select data-rf="${key}" aria-label="${label}" class="${ui[key] ? 'on' : ''}"><option value="">${label}</option>${values.map((v) => `<option ${v === ui[key] ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  const step = (name, n, of, note) => `
    <tr><td class="text company">${name}</td><td class="num">${num(n)}</td><td class="rf-bar"><i style="width:${list.length ? (n / list.length) * 100 : 0}%"></i></td><td class="num">${of === null ? 'N/A' : pct(n, of)}</td><td class="text">${note}</td></tr>`;
  const split = ({ key, name, keeps }) => {
    const here = key === 'litigation' ? list.filter(is(LITIGATION)) : list.filter((c) => c.status === SETTLED && c.kind === key);
    const typical = TYPICAL_CASE.settlement * TYPICAL_CASE.contingency;
    return `<tr><td class="text company">${name}</td><td class="num">${keeps}</td><td class="num">${money(typical * REFERRAL.split[key])}</td><td class="num">${num(here.length)}</td><td class="num">${key === 'litigation' ? 'Not settled yet' : money(sum(here, 'paid'))}</td></tr>`;
  };
  return `
    <section class="card">
      <div class="card-head">
        <div><h2>Referrals at a glance</h2><p class="sub">Cases referred to a Finch partner firm in the last 12 months</p></div>
        <div class="ut-filters" role="group" aria-label="Filter referrals">
          ${select('firm', 'All referring firms', [...new Set(all.map((c) => c.firm))].sort())}
          ${select('state', 'All states', [...new Set(all.map((c) => c.state))].sort())}
        </div>
      </div>
      <div class="kpis">
        <div><span class="k-label">Cases sent</span><b class="k-val">${num(list.length)}</b></div>
        <div><span class="k-label">Signed</span><b class="k-val">${num(signed)} <small>${pct(signed, list.length)} of those sent</small></b></div>
        <div><span class="k-label">Paid to referring firms</span><b class="k-val">${money(sum(list, 'paid'))} <small>from ${num(settled)} settled</small></b></div>
        <div><span class="k-label">Our fees</span><b class="k-val">${money(sum(list, 'ours'))} <small>${money(PRICING.perCase)} × ${num(signed)} signed</small></b></div>
      </div>
      <p class="note">Sample data. Our fees are paid by the partner firm, and they are not part of the revenue on Forecasting &amp; Client Management. The filters apply to the whole page.</p>
    </section>

    <section class="card">
      <h2>How referrals move</h2>
      <p class="sub">How many cases reach each step, and the percentage that came from the step before</p>
      <div class="table-scroll"><table class="cust-table rf-table rf-steps">
        <thead><tr><th class="text">Step</th><th class="num">Cases</th><th><span class="sr">Chart</span></th><th class="num">From the step before</th><th class="text">What happened to the rest</th></tr></thead>
        <tbody>
          ${step('Sent', list.length, null, 'N/A')}
          ${step('Accepted', accepted, list.length, `${num(count(list, is(DECLINED)))} not accepted, ${num(count(list, is(WAITING)))} waiting for an answer`)}
          ${step('Signed', signed, accepted, `${num(count(list, is(LOST)))} did not sign, ${num(count(list, is(CHASING)))} not signed yet`)}
          ${step('Finished pre-litigation', settled + litigation, signed, `${num(working)} still being worked on`)}
        </tbody>
      </table></div>
      <p class="rf-end">Of the ${num(settled + litigation)} that finished pre-litigation, <b>${num(settled)} settled</b> and <b>${num(litigation)} went to litigation</b>.</p>
    </section>

    <section class="card">
      <h2>By referring firm</h2>
      <p class="sub">The law firms that send us cases they cannot take themselves</p>
      ${breakdown(list, 'firm', 'Referring firm', companyLink)}
    </section>

    <section class="card">
      <h2>By state</h2>
      <p class="sub">Where the client is</p>
      ${breakdown(list, 'state', 'State', esc)}
    </section>

    <section class="card">
      <h2>The referral split</h2>
      <p class="sub">What the referring firm keeps of the attorney fee. Finch does not take any part of it.</p>
      <div class="table-scroll"><table class="cust-table rf-table">
        <thead><tr><th class="text">Type of referral</th><th class="num">Referring firm keeps</th><th class="num">On a ${money(TYPICAL_CASE.settlement)} settlement</th><th class="num">Cases here</th><th class="num">Paid so far</th></tr></thead>
        <tbody>${SPLIT_ROWS.map(split).join('')}</tbody>
      </table></div>
      <p class="note">The percentages are from the Finch website, where they are the most a firm can keep before litigation, and they vary with volume and case type. The amounts use the highest percentage and an attorney fee of one third of the settlement.</p>
    </section>

    <section class="card">
      <div class="card-head">
        <div><h2>Every referral</h2><p class="sub">Newest first</p></div>
        <button type="button" class="btn btn-small" data-rf-csv>Export CSV</button>
      </div>
      <div class="table-scroll"><table class="cust-table rf-table">
        <thead><tr><th class="text">Case</th><th class="text">Sent</th><th class="text">Referring firm</th><th class="text">State</th><th class="text">Type of case</th><th class="text">Referred as</th><th class="text">Where it is</th><th class="num">Settled for</th><th class="num">Referring firm’s part</th></tr></thead>
        <tbody>${list.slice(0, ui.shown).map((c) => `
          <tr><td class="text company">${c.id}</td><td class="text nowrap">${day(c.sent)}</td><td class="text">${companyLink(c.firm)}</td><td class="text">${c.state}</td><td class="text">${c.type}</td><td class="text">${KINDS[c.kind]}</td><td class="text">${c.status}</td><td class="num">${c.settlement ? money(c.settlement) : 'N/A'}</td><td class="num">${c.paid ? money(c.paid) : 'N/A'}</td></tr>`).join('') || '<tr><td class="text" colspan="9">No referrals match these filters.</td></tr>'}
        </tbody>
      </table></div>
      ${list.length > ui.shown ? `<button type="button" class="btn btn-small rf-more" data-rf-more>Show more (${num(list.length - ui.shown)})</button>` : ''}
    </section>`;
}

export const referralsView = () => `<div class="rf">${bodyHtml()}</div>`;

export function bindReferrals(root) {
  const body = root.querySelector('.rf');
  const draw = (focus) => { body.innerHTML = bodyHtml(); if (focus) body.querySelector(focus)?.focus({ preventScroll: true }); };
  body.addEventListener('change', (e) => {
    const key = e.target.dataset.rf;
    if (!key) return;
    ui[key] = e.target.value;
    ui.shown = PAGE;
    draw(`[data-rf="${key}"]`);
  });
  body.addEventListener('click', (e) => {
    if (e.target.closest('[data-rf-more]')) { ui.shown += PAGE; draw('[data-rf-more]'); }
    if (e.target.closest('[data-rf-csv]')) {
      downloadCsv('referrals.csv', ['Case', 'Sent', 'Referring firm', 'State', 'Type of case', 'Referred as', 'Where it is', 'Settled for', 'Referring firm’s part', 'Our fee'],
        listed().map((c) => [c.id, day(c.sent), c.firm, c.state, c.type, KINDS[c.kind], c.status, c.settlement ?? 'N/A', c.paid || 'N/A', c.ours || 'N/A']));
    }
  });
}
