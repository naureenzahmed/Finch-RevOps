import { ACCOUNT_BY_ID, fmtDate } from './data.js';
import { save } from './store.js';
import { openCall, openCampaigns, openSnooze, localIso, fromIso, inDays } from './queueDialogs.js';

// Call, Email sequence, LinkedIn, Done and Snooze, as shown on the Priority Lead List and Accounts.
// Both pages keep what was done in the same place (store.js), so they always agree.

// Snoozed until a date. Older snoozes saved a number of days with no start, so they stay until brought back.
export function isSnoozed(mem, id) {
  const v = mem.snoozed[id];
  return Boolean(v) && (!v.includes('-') || v > localIso(new Date()));
}

// When this person was last enrolled: from these buttons if they were, otherwise from the data.
function lastEnrolled(mem, p, channel) {
  const here = mem.enrolled?.[p.id]?.[channel];
  const d = here ? fromIso(here) : channel === 'email' ? p.lastEmail : p.lastLinkedin;
  return d ? `last enrolled ${fmtDate(d)}` : '';
}

// small is for tables: smaller buttons, with the last enrolled date on hover.
export function actionsHtml(a, p, mem, { first = false, small = false } = {}) {
  const done = mem.done[a.id];
  if (done) return `<span class="done-note">Done ${fmtDate(fromIso(done))}</span> <button class="link-btn" type="button" data-undo="${a.id}">Undo</button>`;
  const btn = small ? 'btn mini' : 'btn';
  const sequence = (channel, label) => {
    const last = lastEnrolled(mem, p, channel);
    return `<button class="${btn}" type="button" data-act="${channel}" data-id="${a.id}" ${small && last ? `title="${last[0].toUpperCase()}${last.slice(1)}"` : ''}>${label}${!small && last ? ` <span class="sub">${last}</span>` : ''}</button>`;
  };
  return `
    <button class="${btn}" type="button" data-act="call" data-id="${a.id}">Call</button>
    ${sequence('email', 'Email sequence')}
    ${sequence('linkedin', 'LinkedIn')}
    <button class="${btn} ${first ? 'dark' : ''}" type="button" data-done="${a.id}">Done</button>
    <select class="select small ${small ? 'mini' : ''}" data-snooze="${a.id}" aria-label="Snooze ${a.name}">
      <option value="">Snooze…</option>
      <option value="1">1 day</option>
      <option value="3">3 days</option>
      <option value="7">1 week</option>
      <option value="14">2 weeks</option>
      <option value="pick">Pick days or a date…</option>
    </select>`;
}

// Calls or enrolls one person, or finds their LinkedIn. act is 'call', 'email' or 'linkedin'.
export function runAction(act, a, p, { mem, toast, redraw }) {
  if (act === 'call') {
    openCall(a, p, (from) => toast(`Call to ${p.name} from ${from} (sample data, no call placed)`));
    return;
  }
  const tool = act === 'email' ? 'HubSpot' : 'HeyReach';
  openCampaigns(act, a, p, ({ kind, name }) => {
    if (kind === 'find') {
      toast(`Looking up LinkedIn: ${p.name} (sample data, not sent to HubSpot)`);
      return;
    }
    mem.enrolled = mem.enrolled || {};
    mem.enrolled[p.id] = { ...mem.enrolled[p.id], [act]: localIso(new Date()) };
    save(mem);
    const what = { email: 'Personalized email', inmail: 'InMail', connect: 'Connection request' }[kind];
    toast(what ? `${what} to ${p.name} saved as a draft (sample data, not sent to ${tool})` : `${p.name} enrolled in ${name} (sample data, not sent to HubSpot)`);
    redraw();
  });
}

// personFor gives the person to reach at an account; doneText is what to say when one is marked done.
export function bindActions(el, { mem, toast, redraw, personFor, doneText }) {
  const on = (attr, event, fn) => el.querySelectorAll(`[data-${attr}]`).forEach((x) => x.addEventListener(event, () => fn(x, x.dataset[attr])));
  const snooze = (id, until) => {
    mem.snoozed[id] = until;
    save(mem);
    toast(`${ACCOUNT_BY_ID.get(id).name} snoozed until ${fmtDate(fromIso(until))}`);
    redraw();
  };
  on('done', 'click', (_, id) => {
    mem.done[id] = localIso(new Date());
    save(mem);
    toast(doneText(ACCOUNT_BY_ID.get(id)));
    redraw();
  });
  on('undo', 'click', (_, id) => {
    delete mem.done[id];
    save(mem);
    redraw();
  });
  on('snooze', 'change', (s, id) => {
    const { value } = s;
    s.value = '';
    if (value === 'pick') openSnooze(ACCOUNT_BY_ID.get(id), (until) => snooze(id, until));
    else if (value) snooze(id, localIso(inDays(Number(value))));
  });
  on('act', 'click', (b, act) => {
    const a = ACCOUNT_BY_ID.get(b.dataset.id);
    runAction(act, a, personFor(a), { mem, toast, redraw });
  });
}
