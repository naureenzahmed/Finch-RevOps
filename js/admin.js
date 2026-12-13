import { ACCOUNTS, CONTACTS, NO_CONTACT, UNLINKED, SIZES, STAGES, SLOTS, REPS, TODAY } from './data.js';
import { downloadCsv } from './shared.js';
import { whyHtml } from './why.js';

const BUGS = [
  { id: 1, state: 'fixed', title: 'Snooze on My Accounts came back the next morning', by: 'GTM Lead 2', when: '2026-11-21' },
  { id: 2, state: 'fixed', title: 'Cells export left out the title column', by: 'GTM Lead 3', when: '2026-11-27' },
  { id: 3, state: 'fixed', title: 'Priority Lead List counted a client as showing intent', by: 'GTM Lead 1', when: '2026-12-02' },
  { id: 4, state: 'declined', title: 'Add call duration to the Priority Lead List', by: 'GTM Lead 4', when: '2026-11-30', why: 'The dialer owns call data; this app only knows Call was pressed.' },
];

const SIGNALS = [
  { name: 'LinkedIn ads', status: 'dormant', last: null, points: '10', window: '30d', inWindow: '0 at 0', ever: 0, source: 'Ads platform, companies view export' },
  { name: 'Website intent', status: 'live', last: 0, points: '8–25', window: '30d', inWindow: null, ever: null, source: 'Enrichment provider, web intent' },
  { name: 'High-intent page', status: 'live', last: 0, points: '+10', window: '30d', inWindow: null, ever: null, source: 'Enrichment provider, web intent' },
  { name: 'New hire in events or sourcing', status: 'stalled', last: 38, points: '10', window: '90d', inWindow: '0 at 0', ever: 110, source: 'Enrichment provider, new hires' },
  { name: 'Open events or sourcing role', status: 'stalled', last: 40, points: '5', window: '60d', inWindow: '0 at 0', ever: 253, source: 'Enrichment provider, job postings' },
  { name: 'Email engagement', status: 'live', last: null, points: '3, 8 or 25', window: '30d', inWindow: null, ever: null, source: 'HubSpot last activity, and the incoming email table' },
];

const JOBS = ['Sync', 'Full sync', 'Reclassify', 'Sync replies', 'Sync meetings', 'Re-score', 'Refresh campaign stats', 'Data quality', 'Import messaging', 'Sync deals', 'Association gaps (15 min)', 'Enrichment queue'];

const ui = { bugs: 'open', extraRuns: [], senders: {} };

const daysAgoLabel = (n) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `${day} ${n === 0 ? 'today' : `${n} days ago`}`;
};

function runs() {
  const intent = ACCOUNTS.filter((a) => a.kind === 'intent');
  const withActivity = ACCOUNTS.filter((a) => a.activity).length;
  const base = [];
  let n = 152;
  for (let day = 0; day < 4; day++) {
    const d = new Date(TODAY);
    d.setDate(d.getDate() - day);
    const stamp = (h, m, s) => { const x = new Date(d); x.setHours(h, m, s); return x; };
    base.push({ n: n--, kind: 'enrichment', status: 'succeeded', errors: 0, did: `associate ${UNLINKED.length}, no contacts ${NO_CONTACT.length}, slot gaps ${ACCOUNTS.filter((a) => a.emptySeats).length}`, started: stamp(3, 7 + day, 20 + day), took: `${3 + day}s` });
    base.push({ n: n--, kind: 'incremental', status: 'succeeded', errors: 0, did: `companies in scope ${ACCOUNTS.length.toLocaleString()}, contacts synced ${(CONTACTS.length - day * 37).toLocaleString()}, awareness snapshots written ${12 + day * 3}, accounts showing intent ${intent.length}, accounts with email activity ${withActivity}, coverage recomputed for ${SLOTS.length} slots`, started: stamp(3, 0, 0), took: `${8 + day * 2} min` });
  }
  return [...ui.extraRuns, ...base];
}

function coverage() {
  return SLOTS.map((s) => {
    let filled = 0; let fallback = 0;
    ACCOUNTS.forEach((a) => {
      const inSlot = a.people.filter((p) => p.slotId === s.id);
      if (!inSlot.length) return;
      if (inSlot.some((p) => !p.fallback)) filled++; else fallback++;
    });
    const total = ACCOUNTS.length + NO_CONTACT.length;
    return { label: s.label, filled, fallback, gap: total - filled - fallback, covered: Math.round(((filled + fallback) / total) * 100) };
  });
}

function quality() {
  const pick = (list, every) => list.filter((_, i) => i % every === 0);
  return [
    { issue: 'Contact has no job title', rows: pick(CONTACTS, 9).map((c) => [c.name, c.company]) },
    { issue: 'No contacts associated', rows: NO_CONTACT.map((a) => [a.name, a.domain]) },
    { issue: 'No usable employee count; counted as 1,000+ by the segment stamp', rows: pick(ACCOUNTS, 13).map((a) => [a.name, a.domain]) },
    { issue: 'Contact’s job title is a placeholder such as null or other', rows: pick(CONTACTS, 41).map((c) => [c.name, c.company]) },
    { issue: 'No HubSpot owner', rows: pick(ACCOUNTS, 47).map((a) => [a.name, a.domain]) },
    { issue: 'No usable industry value on any source property', rows: pick(ACCOUNTS, 89).map((a) => [a.name, a.domain]) },
    { issue: 'No domain', rows: pick(ACCOUNTS, 500).map((a) => [a.name, '']) },
    { issue: 'Domain is a consumer mailbox, so it cannot be matched on', rows: pick(ACCOUNTS, 700).map((a) => [a.name, a.domain]) },
  ];
}

export function renderAdmin(el, { toast }) {
  const sizes = SIZES.map((s) => [s, ACCOUNTS.filter((a) => a.size === s).length + NO_CONTACT.filter((a) => a.size === s).length]);
  const stages = [...STAGES].reverse().map((s) => [s.toLowerCase(), ACCOUNTS.filter((a) => a.stage === s).length + (s === 'Unaware' ? NO_CONTACT.length : 0)]);
  const stats = [['accounts', ACCOUNTS.length + NO_CONTACT.length], ...sizes, ...stages];
  const bugCounts = { open: 0, fixed: 0, declined: 0 };
  BUGS.forEach((b) => bugCounts[b.state]++);
  const bugs = BUGS.filter((b) => b.state === ui.bugs);
  const intentN = ACCOUNTS.filter((a) => a.kind === 'intent').length;
  const highN = ACCOUNTS.filter((a) => a.highIntent).length;
  const emailN = ACCOUNTS.filter((a) => a.activity).length;
  const fill = { 'Website intent': [`${intentN * 2} at ${intentN}`, intentN * 3], 'High-intent page': [`${highN} at ${highN}`, highN * 2], 'Email engagement': [`${emailN} accounts`, emailN] };
  const dq = quality();
  const live = SIGNALS.filter((s) => s.status === 'live').length;
  const stalled = SIGNALS.filter((s) => s.status === 'stalled').length;

  el.innerHTML = `
    <h1>Admin</h1>
    ${whyHtml('admin')}
    <p class="lede">Reported bugs, sync health, data quality and committee coverage.</p>
    <div class="ad-stats">${stats.map(([l, v]) => `<div class="stat"><span>${l}</span><b>${v.toLocaleString()}</b></div>`).join('')}</div>

    <h2 class="h2 q-h">Bugs</h2>
    <p class="section-desc">What reps have said is broken. They file one by mentioning the app in Slack, and it lands here.</p>
    <div class="seg small" role="group" aria-label="Bug state">
      ${Object.keys(bugCounts).map((k) => `<button type="button" data-bugs="${k}" class="${k === ui.bugs ? 'on' : ''}" aria-pressed="${k === ui.bugs}">${k[0].toUpperCase() + k.slice(1)} <span class="muted-n">${bugCounts[k]}</span></button>`).join('')}
    </div>
    ${bugs.length ? `<div class="table-wrap" style="margin-top:14px"><table class="data"><thead><tr><th>Bug</th><th>Filed by</th><th>Filed</th>${ui.bugs === 'declined' ? '<th>Why</th>' : ''}</tr></thead>
      <tbody>${bugs.map((b) => `<tr><td>${b.title}</td><td>${b.by}</td><td class="muted">${b.when}</td>${ui.bugs === 'declined' ? `<td class="muted">${b.why}</td>` : ''}</tr>`).join('')}</tbody></table></div>`
      : '<p class="section-desc" style="margin-top:14px">Nothing outstanding. Reps file one by mentioning the app in Slack and it appears here.</p>'}

    <h2 class="h2 q-h">Signals</h2>
    <p class="section-desc" style="max-width:820px">What the awareness score is made of, and whether it is still arriving. Dormant means nobody has ever sent it. Stalled means somebody did and then stopped, which on an account looks exactly like having no activity. Both score nothing.</p>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Signal</th><th>Status</th><th>Last arrived</th><th class="r">Points</th><th class="r">Window</th><th class="r">In window</th><th class="r">Ever</th><th>Where it comes from</th></tr></thead>
        <tbody>${SIGNALS.map((s) => `<tr>
          <td><span class="chip grey tiny">${s.name}</span></td>
          <td><span class="sig ${s.status}">${s.status}</span></td>
          <td class="muted">${s.last == null ? '—' : daysAgoLabel(s.last)}</td>
          <td class="r">${s.points}</td><td class="r">${s.window}</td>
          <td class="r">${s.inWindow ?? fill[s.name][0]}</td>
          <td class="r">${(s.ever ?? fill[s.name][1]).toLocaleString()}</td>
          <td class="muted">${s.source}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="mx-foot">${live} live, ${stalled} stalled, ${SIGNALS.length - live - stalled} dormant, over 30 days. Stage thresholds: Aware 3, Engaged 12, Hot 25.</p>

    <h2 class="h2 q-h">Buying committee coverage</h2>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Slot</th><th class="r">Filled</th><th class="r">By fallback</th><th class="r">Gap</th><th class="r">Covered</th></tr></thead>
        <tbody>${coverage().map((c) => `<tr><td>${c.label}</td><td class="r">${c.filled.toLocaleString()}</td><td class="r">${c.fallback.toLocaleString()}</td><td class="r">${c.gap.toLocaleString()}</td><td class="r">${c.covered}%</td></tr>`).join('')}</tbody>
      </table>
    </div>

    <h2 class="h2 q-h">Data quality</h2>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Issue</th><th class="r">Records</th><th></th></tr></thead>
        <tbody>${dq.filter((d) => d.rows.length).map((d, i) => `<tr><td>${d.issue}</td><td class="r">${d.rows.length.toLocaleString()}</td><td class="r"><button class="record-btn" type="button" data-dq="${i}">CSV</button></td></tr>`).join('')}</tbody>
      </table>
    </div>

    <h2 class="h2 q-h">Awareness: app against HubSpot</h2>
    <p class="section-desc" style="max-width:820px">0 disagree. 0 where the app scored something HubSpot has not recorded, 0 where HubSpot holds a stage the app cannot corroborate from the signals it collects. The app writes nothing back; HubSpot stays the system of record.</p>
    <div class="empty-box">Nothing to show</div>

    <h2 class="h2 q-h">Job changes</h2>
    <p class="section-desc" style="max-width:820px">People in a committee whose current employer no longer matches the account they are filed under. Applying one takes them out of that committee here; HubSpot still has them at the old company.</p>
    <div class="empty-box">Nothing pending. Scanning costs enrichment credits and is off until spending is turned on.</div>

    <h2 class="h2 q-h">LinkedIn senders</h2>
    <p class="section-desc" style="max-width:820px">Which LinkedIn sending account sends on each rep’s behalf. Unset means nobody can enrol a contact that rep owns. A sender that is not connected is listed so the reason is visible.</p>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Rep</th><th>Sends as</th></tr></thead>
        <tbody>${REPS.map((r, i) => {
          const cur = ui.senders[r] ?? r;
          const opts = ['', ...REPS.map((x, k) => (k === 1 ? `${x} (not connected)` : x))];
          return `<tr><td>${r} <span class="muted small">gtmlead${i + 1}@example.com</span></td>
            <td><select class="select small-sq" data-sender="${r}" aria-label="Sender for ${r}">${opts.map((o) => `<option value="${o}" ${o.startsWith(cur) && cur ? 'selected' : ''}>${o || 'Unset'}</option>`).join('')}</select></td></tr>`;
        }).join('')}</tbody>
      </table>
    </div>

    <h2 class="h2 q-h">Jobs</h2>
    <p class="section-desc" style="max-width:820px">Sync reads contacts changed since the last run, which is what you want most days. A full sync reads all of them, and is the one to use after a new field starts being collected: an incremental run never revisits a record that has not changed, so the field stays empty on everybody else.</p>
    <div class="ad-jobs">${JOBS.map((j, i) => `<button class="btn ${i === 0 ? 'dark' : ''}" type="button" data-job="${j}">${j}</button>`).join('')}</div>

    <h2 class="h2 q-h">Recent runs</h2>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Run</th><th>Kind</th><th>Status</th><th class="r">Errors</th><th>What went wrong</th><th>What it did</th><th>Started</th><th>Took</th></tr></thead>
        <tbody>${runs().map((r) => `<tr>
          <td>${r.n}</td><td>${r.kind}</td><td>${r.status}</td><td class="r">${r.errors}</td><td class="muted">${r.wrong || ''}</td>
          <td class="small">${r.did}</td>
          <td class="muted small">${r.started.toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
          <td class="muted small">${r.took}</td></tr>`).join('')}</tbody>
      </table>
    </div>
  `;

  const redraw = () => renderAdmin(el, { toast });
  el.querySelectorAll('[data-bugs]').forEach((b) => b.addEventListener('click', () => { ui.bugs = b.dataset.bugs; redraw(); }));
  el.querySelectorAll('[data-dq]').forEach((b) => b.addEventListener('click', () => {
    const d = dq.filter((x) => x.rows.length)[Number(b.dataset.dq)];
    downloadCsv(`data-quality-${Number(b.dataset.dq) + 1}.csv`, ['Record', 'Detail'], d.rows);
  }));
  el.querySelectorAll('[data-sender]').forEach((s) => s.addEventListener('change', () => {
    ui.senders[s.dataset.sender] = s.value.replace(' (not connected)', '');
    toast(s.value ? `${s.dataset.sender} now sends as ${s.value}` : `${s.dataset.sender} has no sender, so their contacts cannot be enrolled`);
  }));
  el.querySelectorAll('[data-job]').forEach((b) => b.addEventListener('click', () => {
    const all = runs();
    ui.extraRuns.unshift({ n: all[0].n + 1, kind: b.dataset.job.toLowerCase(), status: 'succeeded', errors: 0, did: 'sample run: nothing was read from or written to HubSpot', started: new Date(), took: '1s' });
    toast(`${b.dataset.job} ran on the sample data`);
    redraw();
  }));
}
