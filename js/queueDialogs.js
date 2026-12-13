import { slotById, fmtDate } from './data.js';
import { SCORING, pointsFor } from './points.js';

// The pop-ups behind the Queue's buttons: Call, Email sequence, LinkedIn sequence, Snooze and points,
// the buying committee on Accounts, and each rep's weekly run on Enrichment and Sequencing.
// Each calls onContinue with what was picked, and does nothing if it is closed instead.

/* ---------- Dates, in the viewer's own time zone ---------- */
export const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromIso = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export function inDays(n) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
}
const daysUntil = (d) => Math.round((d - inDays(0)) / 864e5);

/* ---------- Shared pop-up ---------- */
// Without onContinue it is only for reading, so it has a single Close button.
function openDialog({ title, who, body, onContinue }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'q-dialog';
  dlg.setAttribute('aria-labelledby', 'q-dialog-title');
  dlg.innerHTML = `
    <form method="dialog">
      <div class="q-head">
        <div><h2 id="q-dialog-title">${title}</h2><p class="q-who">${who}</p></div>
        <button class="q-close" type="button" aria-label="Close">×</button>
      </div>
      ${body}
      <div class="q-foot">
        ${onContinue ? `<button class="btn" type="button" data-cancel>Cancel</button>
        <button class="btn dark" type="submit" disabled>Continue</button>` : '<button class="btn dark" type="button" data-cancel>Close</button>'}
      </div>
    </form>`;
  document.body.appendChild(dlg);

  const close = () => { dlg.close(); dlg.remove(); };
  dlg.querySelector('.q-close').addEventListener('click', close);
  dlg.querySelector('[data-cancel]').addEventListener('click', close);
  // A press that starts on the backdrop closes it; dragging out of a field does not.
  dlg.addEventListener('mousedown', (e) => { if (e.target === dlg) close(); });
  dlg.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); close(); onContinue?.(); });
  window.addEventListener('hashchange', close);
  dlg.addEventListener('close', () => { window.removeEventListener('hashchange', close); dlg.remove(); });
  dlg.showModal();
  return { dlg, ready: (ok) => { dlg.querySelector('[type="submit"]').disabled = !ok; } };
}

const option = (name, value, label, desc) => `
  <label class="q-option">
    <input type="radio" name="${name}" value="${value}" />
    <span><b>${label}</b>${desc ? `<small>${desc}</small>` : ''}</span>
  </label>`;

/* ---------- Email and LinkedIn campaigns ---------- */

// Three campaigns that fit: by the person's role, by what the account is doing, and by industry.
function campaignsFor(a, p, channel) {
  const slot = slotById(p.slotId);
  const situation = {
    intent: { name: 'Showing Intent Follow-up', why: 'They have shown intent recently' },
    quiet: { name: 'Went Quiet Re-engagement', why: 'They showed intent before and have gone quiet' },
    cold: { name: 'First Touch', why: 'Nobody has worked this account yet' },
  }[a.kind];
  const suffix = channel === 'email' ? 'Automated Sequence' : `- ${a.owner}`;
  return [
    { name: channel === 'email' ? slot.email : slot.linkedin, why: `Matches their role: ${slot.label.toLowerCase()}` },
    { name: `${situation.name} ${suffix}`, why: situation.why },
    { name: `${a.industry} ${suffix}`, why: `Matches their industry: ${a.industry.toLowerCase()}` },
  ];
}

const CHANNELS = {
  linkedin: {
    title: 'HeyReach',
    note: "This will lead you to the HeyReach campaign that this company is linked to. Here are three HeyReach campaigns currently running that fit your prospect's situation. Select the campaign, then click Continue to have them enrolled. All changes will be auto-updated on HubSpot.",
  },
  email: {
    title: 'Email Campaign',
    note: "Here are the email sequences you can enroll this company in. These are three email campaigns currently running that fit your prospect's situation. Select the campaign, then click Continue to have them enrolled. All changes will be auto-updated on HubSpot.",
  },
};

export function openCampaigns(channel, a, p, onContinue) {
  pickCampaign(channel, `${p.name}, ${p.title} · ${a.name}`, CHANNELS[channel].note, campaignsFor(a, p, channel), onContinue);
}

// list is the campaigns to choose from, each with a name and why it fits.
function pickCampaign(channel, who, note, list, onContinue) {
  let picked = null;
  const { dlg, ready } = openDialog({
    title: CHANNELS[channel].title,
    who,
    body: `
      <p class="q-note">${note}</p>
      <fieldset class="q-options"><legend class="sr">Campaign</legend>
        ${list.map((x, i) => option('campaign', i, x.name, x.why)).join('')}
      </fieldset>`,
    onContinue: () => onContinue(picked.name),
  });
  dlg.addEventListener('change', (e) => { picked = list[e.target.value]; ready(true); });
}

/* ---------- One rep's weekly run ---------- */
// Campaigns for many people at once, so they go by what the accounts are doing.
const runCampaigns = (rep, channel) => {
  const suffix = channel === 'email' ? 'Automated Sequence' : `- ${rep.name}`;
  return [
    { name: `Showing Intent Follow-up ${suffix}`, why: 'For accounts that have shown intent recently' },
    { name: `Went Quiet Re-engagement ${suffix}`, why: 'For accounts that showed intent before and have gone quiet' },
    { name: `First Touch ${suffix}`, why: 'For accounts nobody has worked yet' },
  ];
};

// rep has a name, whether the run is on, next week's list size, and for email and linkedin what was
// sent, the weekly limit and when people were last enrolled. linkedin is null without a sender.
// onEnroll gets the channel and the campaign picked; onAccounts opens My Accounts; onSwitch turns the run on or off.
export function openRun(rep, { onEnroll, onAccounts, onSwitch }) {
  const section = (title, fact, detail, button) => `
    <section class="q-run">
      <div><h3>${title}</h3><p><b>${fact}</b></p>${detail ? `<small>${detail}</small>` : ''}</div>
      ${button}
    </section>`;
  const channel = (key, title, fact, label) => section(title, fact,
    `Up to ${rep[key].cap} a week${rep[key].last ? ` · ${rep[key].last}` : ''}`,
    `<button class="btn" type="button" data-do="${key}">${label}</button>`);
  const { dlg } = openDialog({
    title: rep.name,
    who: `Weekly run is ${rep.on ? 'on' : 'off'}`,
    body: `
      <div class="q-runs">
        ${channel('email', 'Email', `${rep.email.sent} sequence${rep.email.sent === '1' ? '' : 's'} started in the last 7 days`, 'Email sequence')}
        ${rep.linkedin
          ? channel('linkedin', 'LinkedIn', `${rep.linkedin.sent} request${rep.linkedin.sent === '1' ? '' : 's'} sent last week`, 'LinkedIn sequence')
          : section('LinkedIn', 'No LinkedIn sender', 'This person only sends email.', '')}
        ${section('Next week’s list', rep.on ? `${rep.list} people` : 'No list yet', rep.on ? '' : 'The weekly run is off for this person.',
          `<span class="q-run-btns"><button class="btn" type="button" data-do="switch">${rep.on ? 'Turn off' : 'Turn on'}</button>
          <button class="btn dark" type="button" data-do="accounts">Continue to My Accounts</button></span>`)}
      </div>`,
  });
  dlg.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.do;
    dlg.close();
    dlg.remove();
    if (key === 'accounts') { onAccounts(); return; }
    if (key === 'switch') { onSwitch(!rep.on); return; }
    const tool = key === 'email' ? 'email sequences' : 'HeyReach campaigns';
    pickCampaign(key, rep.name,
      `Here are three ${tool} currently running. Select one, then click Continue to enroll up to ${rep[key].cap} people from the accounts ${rep.name} owns. All changes will be auto-updated on HubSpot.`,
      runCampaigns(rep, key), (campaign) => onEnroll(key, campaign));
  }));
}

/* ---------- How the points add up ---------- */
const plural = (n) => `${n} point${n === 1 ? '' : 's'}`;

export function openPoints(a) {
  // A company that went quiet shows the points it had before that.
  const before = a.kind === 'quiet';
  const total = before ? a.wasPoints : a.points;
  // Points the card says were added lately get a row of their own; the rest come from SCORING.
  const recent = before ? 0 : a.delta || 0;
  const counts = pointsFor(a, total - recent);
  const tag = (t) => t[0].toUpperCase() + t.slice(1);
  openDialog({
    title: `${plural(total)}${before ? `, ${a.wasDaysAgo} days ago` : ''}`,
    who: a.name,
    body: `
      <table class="q-points">
        <thead><tr><th scope="col">How points are earned</th><th scope="col">Times</th><th scope="col">Points</th></tr></thead>
        <tbody>${SCORING.map((s) => `
          <tr class="${counts[s.key] ? '' : 'none'}"><th scope="row">${s.label}<small>${s.each} points each</small></th><td>${counts[s.key]}</td><td>${counts[s.key] * s.each}</td></tr>`).join('')}
          ${recent ? `<tr><th scope="row">${tag(a.deltaTag)}<small>Added in the last 14 days</small></th><td>1</td><td>${recent}</td></tr>` : ''}
        </tbody>
        <tfoot>
          <tr><th scope="row" colspan="2">Total${before ? ` ${a.wasDaysAgo} days ago` : ''}</th><td>${total}</td></tr>
          ${before ? `<tr class="lost"><th scope="row" colspan="2">Gone quiet on ${a.dropTags.join(' and ')}</th><td>−${a.drop}</td></tr>
          <tr><th scope="row" colspan="2">Points now</th><td>${a.points}</td></tr>` : ''}
        </tfoot>
      </table>`,
  });
}

/* ---------- One role on the buying committee ---------- */
// p is the person in that role, or null when nobody has been found. onAction gets
// 'linkedin' (HeyReach), 'email' (HubSpot) or 'call'.
export function openCommitteeRole(a, role, p, isKey, onAction) {
  const { dlg } = openDialog({
    title: role,
    who: a.name,
    body: p ? `
      <div class="q-member">
        <div><b>${p.name}</b><small>${p.title}</small></div>
        <span class="role ${isKey ? 'filled' : 'fallback'}">${isKey ? 'Key Contact' : 'Not Key Contact'}</span>
      </div>
      <div class="q-member-actions">
        <button class="btn" type="button" data-do="linkedin">Enroll in HeyReach</button>
        <button class="btn" type="button" data-do="email">Enroll in HubSpot</button>
        <button class="btn" type="button" data-do="call">Call</button>
      </div>` : '<p class="q-note">Nobody has been found for this role yet.</p>',
  });
  dlg.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => { dlg.close(); dlg.remove(); onAction(b.dataset.do); }));
}

/* ---------- Call ---------- */
export function openCall(a, p, onContinue) {
  const { dlg, ready } = openDialog({
    title: 'Call',
    who: `${p.name}, ${p.title} · ${a.name}`,
    body: `
      <p class="q-note">You will be cold calling this company. Choose how to call from the following options. When you click Continue, we will pull the call information from your Granola or your Sybill.</p>
      <fieldset class="q-options"><legend class="sr">Call from</legend>
        ${option('from', 'your personal number', 'Your personal number')}
        ${option('from', 'a Nooks online number', 'Nooks online number')}
        ${option('from', 'other', 'Other')}
      </fieldset>
      <input class="q-input" type="text" placeholder="Number or tool to call from" aria-label="Number or tool to call from" hidden />`,
    onContinue: () => onContinue(from()),
  });
  const other = dlg.querySelector('.q-input');
  const choice = () => dlg.querySelector('input[name="from"]:checked')?.value;
  const from = () => (choice() === 'other' ? other.value.trim() : choice());
  dlg.addEventListener('change', (e) => {
    if (e.target.name !== 'from') return;
    other.hidden = choice() !== 'other';
    if (!other.hidden) other.focus();
    ready(Boolean(from()));
  });
  other.addEventListener('input', () => ready(Boolean(from())));
}

/* ---------- Snooze until a picked day ---------- */
const MAX_DAYS = 365;

export function openSnooze(a, onContinue) {
  let picked = inDays(1);
  let month = new Date(picked.getFullYear(), picked.getMonth(), 1);

  const { dlg, ready } = openDialog({
    title: 'Snooze',
    who: a.name,
    body: `
      <label class="q-days">Number of days <input class="q-input" type="number" min="1" max="${MAX_DAYS}" step="1" value="1" /></label>
      <div class="q-cal"></div>
      <p class="q-until" aria-live="polite"></p>`,
    onContinue: () => onContinue(localIso(picked)),
  });
  const days = dlg.querySelector('input[type="number"]');
  const cal = dlg.querySelector('.q-cal');
  const until = dlg.querySelector('.q-until');

  const draw = () => {
    const y = month.getFullYear();
    const m = month.getMonth();
    const blanks = month.getDay();
    const count = new Date(y, m + 1, 0).getDate();
    const cells = Array.from({ length: count }, (_, i) => {
      const d = new Date(y, m, i + 1);
      const n = daysUntil(d);
      const on = picked && localIso(d) === localIso(picked);
      return `<button type="button" data-day="${localIso(d)}" class="${on ? 'on' : ''} ${n === 0 ? 'today' : ''}" ${n < 1 || n > MAX_DAYS ? 'disabled' : ''} aria-pressed="${on}" aria-label="${fmtDate(d)}">${i + 1}</button>`;
    }).join('');
    cal.innerHTML = `
      <div class="q-cal-head">
        <button class="btn" type="button" data-step="-1" aria-label="Previous month" ${daysUntil(month) < 1 ? 'disabled' : ''}>‹</button>
        <b aria-live="polite">${month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>
        <button class="btn" type="button" data-step="1" aria-label="Next month" ${daysUntil(new Date(y, m + 1, 1)) > MAX_DAYS ? 'disabled' : ''}>›</button>
      </div>
      <div class="q-cal-grid">
        ${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => `<span aria-hidden="true">${d}</span>`).join('')}
        ${'<i></i>'.repeat(blanks)}${cells}
      </div>`;
    until.textContent = picked ? `Back on your list on ${fmtDate(picked)}` : `Enter 1 to ${MAX_DAYS} days`;
    ready(Boolean(picked));
  };

  days.addEventListener('input', () => {
    const n = Number(days.value);
    picked = Number.isInteger(n) && n >= 1 && n <= MAX_DAYS ? inDays(n) : null;
    if (picked) month = new Date(picked.getFullYear(), picked.getMonth(), 1);
    draw();
  });
  cal.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { day, step } = b.dataset;
    if (day) {
      picked = fromIso(day);
      days.value = daysUntil(picked);
    } else {
      month = new Date(month.getFullYear(), month.getMonth() + Number(step), 1);
    }
    draw();
    // Redrawing drops focus, so put it back for keyboard use.
    cal.querySelector(day ? `[data-day="${day}"]` : `[data-step="${step}"]`).focus();
  });
  draw();
  days.select();
}
