import { ACCOUNTS, ACCOUNT_BY_ID, ME, fmtDate, isoDate } from './data.js';
import { load, save } from './store.js';
import { companyLink } from './companyPanel.js';
import { openCall, openCampaigns, openPoints, openSnooze, localIso, fromIso, inDays } from './queueDialogs.js';
import { whyHtml } from './why.js';

const SHARE = '<svg class="share" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="13.5" cy="4" r="2"/><circle cx="4.5" cy="9" r="2"/><circle cx="13.5" cy="14" r="2"/><path d="m6.3 8 5.4-3M6.3 10l5.4 3"/></svg>';
const LINKEDIN = '<svg class="li" viewBox="0 0 18 18" aria-label="LinkedIn profile" role="img"><rect x="1" y="1" width="16" height="16" rx="2" fill="currentColor"/><path d="M5 7.5v5.5M5 5v.01M8 13V7.5M8 10c0-1.6 1-2.5 2.2-2.5S12.5 8.2 12.5 10v3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';

const SECTIONS = [
  { kind: 'intent', title: 'Showing intent', desc: "Something has happened recently. This is today's work." },
  { kind: 'quiet', title: 'Went quiet', desc: 'Showed intent once and does not now. They know who we are, which is a different opening from a cold one.' },
  { kind: 'cold', title: 'Not started', desc: 'Nobody has worked these yet. Start with the ones that have the most people mapped.' },
];
const PAGE = 10;

// Snoozed until a date. Older snoozes saved a number of days with no start, so they stay until brought back.
function isSnoozed(mem, id) {
  const v = mem.snoozed[id];
  return Boolean(v) && (!v.includes('-') || v > localIso(new Date()));
}

const ui = { book: 'mine', shown: {} };

// The person to reach at an account. This list shows a stand-in name with their real job title.
const leadOf = (a) => ({ ...a.people[0], name: 'Lead name' });

export function renderQueue(el, { search, toast }) {
  const mem = load();
  const inBook = ACCOUNTS.filter((a) => ui.book === 'all' || a.owner === ME);
  const matches = inBook.filter((a) => !search
    || a.name.toLowerCase().includes(search)
    || a.people.some((p) => p.name.toLowerCase().includes(search)));

  const people = inBook.reduce((n, a) => n + a.people.length, 0);
  const intent = inBook.filter((a) => a.kind === 'intent').length;
  const moved = inBook.filter((a) => a.delta || a.drop).length;
  const toSequence = inBook.reduce((n, a) => n + a.unsequenced, 0);
  const doneCount = inBook.filter((a) => mem.done[a.id]).length;

  el.innerHTML = `
    <h1>Priority Lead List</h1>
    ${whyHtml('queue')}
    <p class="lede">Your book, in the order to work it. Warmest first, then the ones that went quiet, then the ones nobody has started.</p>
    <div class="seg" role="group" aria-label="Whose accounts">
      <button type="button" data-book="mine" class="${ui.book === 'mine' ? 'on' : ''}" aria-pressed="${ui.book === 'mine'}">My book</button>
      <button type="button" data-book="all" class="${ui.book === 'all' ? 'on' : ''}" aria-pressed="${ui.book === 'all'}">All accounts</button>
    </div>
    <div class="progress" title="${doneCount} of ${inBook.length} accounts done today"><span style="width:${inBook.length ? (doneCount / inBook.length) * 100 : 0}%"></span></div>
    <div class="summary"><b>${intent} showing intent</b> · ${moved} moved · ${toSequence} people still to sequence · out of ${people.toLocaleString()} in ${ui.book === 'mine' ? 'your book' : 'all accounts'}</div>
    ${search && !matches.length ? '<div class="empty-view">Nothing in this view matches your search.</div>' : ''}
    ${SECTIONS.map((s) => section(s, matches, mem)).join('')}
    ${doneSection(matches, mem)}
  `;

  const redraw = () => renderQueue(el, { search, toast });

  el.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', () => {
    ui.book = b.dataset.book;
    ui.shown = {};
    redraw();
  }));
  el.querySelectorAll('[data-more]').forEach((b) => b.addEventListener('click', () => {
    ui.shown[b.dataset.more] = (ui.shown[b.dataset.more] || PAGE) + PAGE;
    redraw();
  }));
  el.querySelectorAll('[data-done]').forEach((b) => b.addEventListener('click', () => {
    mem.done[b.dataset.done] = localIso(new Date());
    save(mem);
    toast(`${ACCOUNT_BY_ID.get(b.dataset.done).name} moved to Done, at the bottom of the list`);
    redraw();
  }));
  el.querySelectorAll('[data-undo]').forEach((b) => b.addEventListener('click', () => {
    delete mem.done[b.dataset.undo];
    save(mem);
    redraw();
  }));
  const snooze = (id, until) => {
    mem.snoozed[id] = until;
    save(mem);
    toast(`${ACCOUNT_BY_ID.get(id).name} snoozed until ${fmtDate(fromIso(until))}`);
    redraw();
  };
  el.querySelectorAll('[data-snooze]').forEach((s) => s.addEventListener('change', () => {
    const { value } = s;
    const id = s.dataset.snooze;
    s.value = '';
    if (value === 'pick') openSnooze(ACCOUNT_BY_ID.get(id), (until) => snooze(id, until));
    else if (value) snooze(id, localIso(inDays(Number(value))));
  }));
  el.querySelectorAll('[data-unsnooze]').forEach((b) => b.addEventListener('click', () => {
    inBook.filter((a) => a.kind === b.dataset.unsnooze).forEach((a) => delete mem.snoozed[a.id]);
    save(mem);
    redraw();
  }));
  el.querySelectorAll('[data-points]').forEach((b) => b.addEventListener('click', () => openPoints(ACCOUNT_BY_ID.get(b.dataset.points))));
  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    const a = ACCOUNT_BY_ID.get(b.dataset.id);
    const p = leadOf(a);
    const { act } = b.dataset;
    if (act === 'call') {
      openCall(a, p, (from) => toast(`Call to ${p.name} from ${from} (sample data, no call placed)`));
    } else if (act === 'find') {
      toast(`Looking up LinkedIn: ${p.name} (sample data, not sent to HubSpot)`);
    } else {
      openCampaigns(act, a, p, (campaign) => {
        mem.enrolled = mem.enrolled || {};
        mem.enrolled[p.id] = { ...mem.enrolled[p.id], [act]: localIso(new Date()) };
        save(mem);
        toast(`${p.name} enrolled in ${campaign} (sample data, not sent to HubSpot)`);
        redraw();
      });
    }
  }));
}

function section(s, accounts, mem) {
  const all = accounts.filter((a) => a.kind === s.kind && !mem.done[a.id]).sort((a, b) => (b.points + (b.drop || 0)) - (a.points + (a.drop || 0)));
  if (!all.length) return '';
  const snoozed = all.filter((a) => isSnoozed(mem, a.id));
  const live = all.filter((a) => !isSnoozed(mem, a.id));
  const limit = ui.shown[s.kind] || PAGE;
  const showing = live.slice(0, limit);
  return `
    <div class="section-head"><h2>${s.title}</h2><span class="n">${live.length > limit ? `${limit} of ${live.length}` : live.length}</span></div>
    <p class="section-desc">${s.desc}</p>
    ${showing.map((a, i) => card(a, i, mem)).join('')}
    ${live.length > limit ? `<button class="btn more" type="button" data-more="${s.kind}">Show ${Math.min(PAGE, live.length - limit)} more</button>` : ''}
    ${snoozed.length ? `<p class="snoozed">${snoozed.length} snoozed · <button class="link-btn" type="button" data-unsnooze="${s.kind}">Bring them back</button></p>` : ''}
  `;
}

// Everything marked done, most recent first, at the bottom of the queue.
function doneSection(accounts, mem) {
  const order = Object.keys(mem.done);
  const all = accounts.filter((a) => mem.done[a.id]).sort((a, b) => order.indexOf(b.id) - order.indexOf(a.id));
  if (!all.length) return '';
  const limit = ui.shown.done || PAGE;
  return `
    <div class="section-head"><h2>Done</h2><span class="n">${all.length > limit ? `${limit} of ${all.length}` : all.length}</span></div>
    <p class="section-desc">Accounts you have marked done. Undo puts one back where it was.</p>
    ${all.slice(0, limit).map((a, i) => card(a, i, mem)).join('')}
    ${all.length > limit ? `<button class="btn more" type="button" data-more="done">Show ${Math.min(PAGE, all.length - limit)} more</button>` : ''}
  `;
}

// When this person was last enrolled: from the Queue if they were, otherwise from the data.
function lastEnrolled(mem, p, channel, fromData) {
  const here = mem.enrolled?.[p.id]?.[channel];
  const d = here ? fromIso(here) : fromData;
  return d ? ` <span class="sub">last enrolled ${fmtDate(d)}</span>` : '';
}

const pointsButton = (a, n, cls) => `<button class="${cls}" type="button" data-points="${a.id}" aria-haspopup="dialog" title="See how these points add up">${n} pts</button>`;

function card(a, i, mem) {
  const p = leadOf(a);
  const done = mem.done[a.id];
  const right = a.kind === 'quiet'
    ? `<span class="chip outline">Re-engage${a.wasQualified ? ' · was qualified' : ''}</span>`
    : `<span class="badge ${a.stage}">${a.stage}</span>${pointsButton(a, a.points, 'pts')}`;

  const chips = [
    a.unsequenced ? `<span class="chip amber">${a.unsequenced} of ${a.people.length} mapped people not in a recent sequence</span>` : '',
  ].join('');

  return `
    <article class="qcard ${a.kind === 'quiet' ? 'quiet' : ''} ${i === 0 && a.kind === 'intent' && !done ? 'first' : ''} ${done ? 'done' : ''}">
      <div class="qtop">
        <span class="num">${i + 1}</span>
        ${companyLink(a.name, 'acct')}
        ${SHARE}
        <span class="meta">${a.industry} · ${a.size}</span>
        <span class="right">${right}</span>
      </div>
      <div class="qbody">${body(a)}</div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}
      <div class="person">
        <span class="who">${p.name}, <span>${p.title}</span> ${p.linkedin ? LINKEDIN : ''} ${SHARE}</span>
        <div class="actions">
          ${done
            ? `<span class="done-note">Done ${fmtDate(fromIso(done))}</span> <button class="link-btn" type="button" data-undo="${a.id}">Undo</button>`
            : `
            <button class="btn" type="button" data-act="call" data-id="${a.id}">Call</button>
            <button class="btn" type="button" data-act="email" data-id="${a.id}">Email sequence${lastEnrolled(mem, p, 'email', p.lastEmail)}</button>
            ${p.linkedin
              ? `<button class="btn" type="button" data-act="linkedin" data-id="${a.id}">LinkedIn sequence${lastEnrolled(mem, p, 'linkedin', p.lastLinkedin)}</button>`
              : `<button class="btn" type="button" data-act="find" data-id="${a.id}">Find LinkedIn</button>`}
            <button class="btn ${i === 0 && a.kind === 'intent' ? 'dark' : ''}" type="button" data-done="${a.id}">Done</button>
            <select class="select small" data-snooze="${a.id}" aria-label="Snooze ${a.name}">
              <option value="">Snooze…</option>
              <option value="1">1 day</option>
              <option value="3">3 days</option>
              <option value="7">1 week</option>
              <option value="14">2 weeks</option>
              <option value="pick">Pick days or a date…</option>
            </select>`}
        </div>
      </div>
    </article>`;
}

function body(a) {
  if (a.kind === 'intent') {
    const lines = [];
    if (a.visits) lines.push(`<li>${a.visits} visit${a.visits > 1 ? 's' : ''} in the last 30 days, the most recent ${isoDate(a.lastVisit)}</li>`);
    if (a.highIntent) lines.push(`<li>${a.highIntent} high-intent view${a.highIntent > 1 ? 's' : ''} in the window, the most recent ${isoDate(a.lastVisit)}</li>`);
    const delta = a.delta ? `<p><b>+${a.delta} points</b> in the last 14 days, after <span class="chip teal">${a.deltaTag}</span></p>` : '';
    return `${delta}${lines.length ? `<ul>${lines.join('')}</ul>` : ''}`;
  }
  if (a.kind === 'quiet') {
    const tags = a.dropTags.map((t) => `<span class="chip amber">${t}</span>`).join(' and ');
    return `
      <p>Was ${a.wasStage}, ${pointsButton(a, a.wasPoints, 'link-btn')}, ${a.wasDaysAgo} days ago</p>
      <p><b>−${a.drop} points</b> in the last 14 days, gone quiet on ${tags} ${a.wasStage} → ${a.stage}</p>`;
  }
  return a.points
    ? '<p>Some early engagement, but nobody has worked this account yet.</p>'
    : '<p>No visits or replies yet. Nobody here is in a sequence.</p>';
}
