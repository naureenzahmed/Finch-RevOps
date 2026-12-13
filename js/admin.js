import { ACCOUNTS, CONTACTS, NO_CONTACT, REPS } from './data.js';
import { downloadCsv } from './shared.js';
import { whyHtml } from './why.js';

// What was picked here is kept in this browser.
const KEY = 'finch-revops-admin';
const ui = { linkedin: {}, email: {}, connected: {} };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  for (const k of Object.keys(ui)) if (s?.[k] && typeof s[k] === 'object') ui[k] = s[k];
} catch { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* storage off: lasts this visit only */ } };

function quality() {
  const pick = (list, every) => list.filter((_, i) => i % every === 0);
  return [
    { issue: 'Contact has no job title', rows: pick(CONTACTS, 9).map((c) => [c.name, c.company]) },
    { issue: 'No contacts associated', rows: NO_CONTACT.map((a) => [a.name, a.domain]) },
    { issue: 'No usable employee count, so it is counted as 1–10', rows: pick(ACCOUNTS, 13).map((a) => [a.name, a.domain]) },
    { issue: 'Contact’s job title is a placeholder, such as “null” or “other”', rows: pick(CONTACTS, 41).map((c) => [c.name, c.company]) },
    { issue: 'No HubSpot owner', rows: pick(ACCOUNTS, 47).map((a) => [a.name, a.domain]) },
    { issue: 'No usable practice area in any of the sources', rows: pick(ACCOUNTS, 89).map((a) => [a.name, a.domain]) },
    { issue: 'No domain', rows: pick(ACCOUNTS, 500).map((a) => [a.name, '']) },
    { issue: 'Domain is a personal email provider, so it cannot be matched to a law firm', rows: pick(ACCOUNTS, 700).map((a) => [a.name, a.domain]) },
  ];
}

/* ---------- Senders ---------- */
// Who can send on each channel. A sender with off: true is not connected, so it cannot send.
// engaged is the sequences each rep's sender is in. SAMPLE DATA.
const mailbox = (i) => `${REPS[i].toLowerCase().replace(/ /g, '.')}@example.com`;
const FOLLOW_UP = 'Showing Intent Follow-up';
const WENT_QUIET = 'Went Quiet Reengagement';
const FIRST_TOUCH = 'First Touch';
const SENDERS = {
  linkedin: {
    title: 'LinkedIn/HeyReach Sender',
    desc: 'Which LinkedIn account sends for each rep through HeyReach and the sequences it is in.',
    options: REPS.map((name) => ({ name, off: name === 'Ellie Bowmer' })),
    engaged: [[FOLLOW_UP, FIRST_TOUCH], [WENT_QUIET], [FOLLOW_UP, WENT_QUIET, FIRST_TOUCH], [FIRST_TOUCH], [FOLLOW_UP], [FIRST_TOUCH], [WENT_QUIET, FIRST_TOUCH]],
  },
  email: {
    title: 'Email/HubSpot Sender',
    desc: 'Which mailbox sends for each rep through HubSpot and the sequences it is in.',
    options: REPS.map((_, i) => ({ name: mailbox(i) })),
    engaged: [[FIRST_TOUCH], [FOLLOW_UP, WENT_QUIET], [FOLLOW_UP], [WENT_QUIET, FIRST_TOUCH], [FOLLOW_UP, FIRST_TOUCH], [WENT_QUIET], [FOLLOW_UP]],
  },
};

function senderSection(channel) {
  const { title, desc, options, engaged } = SENDERS[channel];
  return `
    <h2 class="h2 q-h">${title}</h2>
    <p class="section-desc">${desc}</p>
    <div class="table-wrap">
      <table class="data ad-senders">
        <thead><tr><th>Rep</th><th>Sends as</th><th>Active</th><th>Sequences Engaged In</th></tr></thead>
        <tbody>${REPS.map((rep, i) => {
          const picked = ui[channel][rep] ?? options[i].name;
          const sender = options.find((o) => o.name === picked);
          const active = Boolean(sender && !sender.off);
          return `<tr><td>${rep} <span class="muted small">${mailbox(i)}</span></td>
            <td><select class="select small-sq" data-sender="${channel}|${rep}" aria-label="${title} for ${rep}">
              <option value="">Unset</option>
              ${options.map((o) => `<option value="${o.name}" ${o === sender ? 'selected' : ''}>${o.name}${o.off ? ' (not connected)' : ''}</option>`).join('')}</select></td>
            <td><span class="sig ${active ? 'live' : 'dormant'}">${active ? 'Active' : 'Not active'}</span></td>
            <td>${active ? `<div class="ad-seqs">${engaged[i].map((s) => `<span class="chip grey tiny">${s}</span>`).join('')}</div>` : '<span class="muted">None</span>'}</td></tr>`;
        }).join('')}</tbody>
      </table>
    </div>`;
}

/* ---------- Connectors ---------- */
// The software Finch uses. Connect and Disconnect only change what this page shows; nothing is linked yet.
const CONNECTORS = [
  { name: 'HubSpot', use: 'CRM and email sequencing' },
  { name: 'HeyReach', use: 'LinkedIn messaging' },
  { name: 'LinkedIn', use: 'Profiles and connection requests' },
  { name: 'Sybill', use: 'Sales call notes and follow-ups' },
  { name: 'Granola', use: 'Meeting notes' },
  { name: 'Nooks', use: 'Online calling and AI dialer' },
];

function connectorSection() {
  return `
    <h2 class="h2 q-h">Connectors</h2>
    <p class="section-desc">This is the software that Finch uses. Since this is a prototype, connecting one here only changes what you see on this page.</p>
    <ul class="ad-connectors">${CONNECTORS.map(({ name, use }) => {
      const on = Boolean(ui.connected[name]);
      return `<li><div><b>${name}</b><span>${use}</span></div>
        <span class="sig ${on ? 'live' : 'dormant'}">${on ? 'Connected' : 'Not connected'}</span>
        <button class="btn mini ${on ? '' : 'dark'}" type="button" data-connect="${name}" aria-label="${on ? 'Disconnect' : 'Connect'} ${name}">${on ? 'Disconnect' : 'Connect'}</button></li>`;
    }).join('')}</ul>`;
}

export function renderAdmin(el, { toast }) {
  const dq = quality().filter((d) => d.rows.length);
  el.innerHTML = `
    <h1>Admin</h1>
    ${whyHtml('admin')}
    ${connectorSection()}
    ${senderSection('linkedin')}
    ${senderSection('email')}

    <h2 class="h2 q-h">Data quality</h2>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>Issue</th><th class="r">Records</th><th></th></tr></thead>
        <tbody>${dq.map((d, i) => `<tr><td>${d.issue}</td><td class="r">${d.rows.length.toLocaleString()}</td><td class="r"><button class="record-btn" type="button" data-dq="${i}">CSV</button></td></tr>`).join('')}</tbody>
      </table>
    </div>
  `;

  // Draw again after a change, with the keyboard still on the same control.
  const changed = (selector) => { save(); renderAdmin(el, { toast }); el.querySelector(selector)?.focus(); };
  el.querySelectorAll('[data-dq]').forEach((b) => b.addEventListener('click', () => {
    const n = Number(b.dataset.dq);
    downloadCsv(`data-quality-${n + 1}.csv`, ['Record', 'Detail'], dq[n].rows);
  }));
  el.querySelectorAll('[data-sender]').forEach((s) => s.addEventListener('change', () => {
    const [channel, rep] = s.dataset.sender.split('|');
    ui[channel][rep] = s.value;
    changed(`[data-sender="${s.dataset.sender}"]`);
    toast(s.value ? `${rep} now sends as ${s.value}` : `${rep} has no sender, so their contacts cannot be enrolled`);
  }));
  el.querySelectorAll('[data-connect]').forEach((b) => b.addEventListener('click', () => {
    const name = b.dataset.connect;
    ui.connected[name] = !ui.connected[name];
    changed(`[data-connect="${name}"]`);
    toast(`${name} ${ui.connected[name] ? 'connected' : 'disconnected'} (sample only, nothing is linked)`);
  }));
}
