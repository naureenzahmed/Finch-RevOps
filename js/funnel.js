import { STATUSES, SIGNED, statusOf } from './accountStatus.js';
import { rng } from './rng.js';
import { CUSTOMERS } from '../revenue-ops/js/customers.js';

// "How deals move from stage to stage" on Performance: how many law firms reached each stage, and how many
// of them moved on to the next. It counts the statuses on Accounts, the past deals there, the MQLs and SQLs
// in the Analysis Table, and the clients in Revenue Operations, who went through every stage.

export const JOURNEY = ['MQL', 'SQL', ...STATUSES];
const at = (stage) => JOURNEY.indexOf(stage);

// How far a past deal got, from the history on Accounts. "Reached legal" covers two stages here, so about
// one in three is counted at Negotiations. SAMPLE DATA: which ones is made up.
const FURTHEST = { 'was qualified': 'SQL', 'meeting booked': 'Discovery meeting', 'meeting happened': 'Discovery meeting', 'reached scoping': 'Security meeting', 'reached pricing': 'Pricing meeting' };
export const pastStage = (a) => FURTHEST[a.history.furthest] || (rng(`legal-${a.name}`)() < 0.35 ? 'Negotiations' : 'Contract review');

// leads is one { account, mql, sql } per law firm; mem is what this browser remembers.
export function stageMoves(leads, mem) {
  const here = JOURNEY.map(() => 0);
  const stopped = JOURNEY.map(() => 0);
  here[at(SIGNED)] = CUSTOMERS.length;
  for (const { account, mql, sql } of leads) {
    const status = statusOf(account, mem);
    if (status) here[at(status)] += 1;
    else if (account.history) stopped[at(pastStage(account))] += 1;
    else if (sql || mql) here[at(sql ? 'SQL' : 'MQL')] += 1;
  }
  const reached = JOURNEY.map((_, i) => here.slice(i).concat(stopped.slice(i)).reduce((x, y) => x + y, 0));
  return JOURNEY.map((stage, i) => ({
    stage, reached: reached[i], here: here[i], stopped: stopped[i],
    moved: i < JOURNEY.length - 1 ? reached[i + 1] : null,
    rate: i < JOURNEY.length - 1 && reached[i] ? reached[i + 1] / reached[i] : null,
  }));
}

const pct = (v) => `${Math.round(v * 100)}%`;
const int = (v) => v.toLocaleString('en-US');

export function funnelView(leads, mem) {
  const rows = stageMoves(leads, mem);
  const rated = rows.filter((r) => r.rate !== null);
  const worst = rated.reduce((low, r) => (r.rate < low.rate ? r : low));
  const best = rated.reduce((high, r) => (r.rate > high.rate ? r : high));
  const mark = (r) => (r === worst ? ['fn-low', ' <span class="chip bad tiny">Biggest drop</span>'] : r === best ? ['fn-high', ' <span class="chip teal tiny">Best step</span>'] : ['', '']);
  const next = (r) => JOURNEY[at(r.stage) + 1];
  const top = rows[0].reached;
  const signed = rows[rows.length - 1].reached;
  const meetings = rows[at('Discovery meeting')];
  return `
    <div class="stat-row fn-stats">
      <div class="stat"><span>Biggest drop</span><b>${worst.stage} to ${next(worst)}</b><small>Only ${pct(worst.rate)} move on: ${int(worst.moved)} of ${int(worst.reached)} law firms</small></div>
      <div class="stat"><span>Best step</span><b>${best.stage} to ${next(best)}</b><small>${pct(best.rate)} move on: ${int(best.moved)} of ${int(best.reached)} law firms</small></div>
      <div class="stat"><span>Discovery meeting to signed contract</span><b>${pct(signed / meetings.reached)}</b><small>${int(signed)} of ${int(meetings.reached)} law firms</small></div>
      <div class="stat"><span>MQL to signed contract</span><b>${((signed / top) * 100).toFixed(1)}%</b><small>${int(signed)} of ${int(top)} law firms</small></div>
    </div>
    <div class="table-wrap">
      <table class="data fn-table">
        <thead><tr><th>Stage</th><th class="r">Reached it</th><th class="wp-bar-col"><span class="sr">Chart</span></th><th class="r">Moved to the next stage</th><th class="r">Still at this stage</th><th class="r">Stopped here</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr class="${mark(r)[0]}"><td>${r.stage}${mark(r)[1]}</td><td class="r">${int(r.reached)}</td>
            <td class="wp-bar-col"><i class="wp-bar" style="width:${(r.reached / top) * 100}%"></i></td>
            <td class="r">${r.rate === null ? '<span class="dash">N/A</span>' : `<b>${pct(r.rate)}</b>`}</td>
            <td class="r">${r.rate === null ? '<span class="dash">N/A</span>' : int(r.here)}</td><td class="r">${r.rate === null ? '<span class="dash">N/A</span>' : int(r.stopped)}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="mx-foot" style="max-width:900px">Sample data. This covers every law firm on record, whatever time period is picked elsewhere on the page, and a firm is counted at its furthest stage and every stage before it. Firms that are still at a stage may move on later, so the percentages can rise. Signed contracts include the clients in Revenue Operations.</p>`;
}
