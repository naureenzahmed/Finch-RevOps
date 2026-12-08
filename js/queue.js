import { ACCOUNTS, ME, fmtDate, isoDate } from './data.js';
import { load, save } from './store.js';

const SHARE = '<svg class="share" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="13.5" cy="4" r="2"/><circle cx="4.5" cy="9" r="2"/><circle cx="13.5" cy="14" r="2"/><path d="m6.3 8 5.4-3M6.3 10l5.4 3"/></svg>';
const LINKEDIN = '<svg class="li" viewBox="0 0 18 18" aria-label="LinkedIn profile" role="img"><rect x="1" y="1" width="16" height="16" rx="2" fill="currentColor"/><path d="M5 7.5v5.5M5 5v.01M8 13V7.5M8 10c0-1.6 1-2.5 2.2-2.5S12.5 8.2 12.5 10v3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';

const SECTIONS = [
  { kind: 'intent', title: 'Showing intent', desc: "Something has happened recently. This is today's work." },
  { kind: 'quiet', title: 'Went quiet', desc: 'Showed intent once and does not now. They know who we are, which is a different opening from a cold one.' },
  { kind: 'cold', title: 'Not started', desc: 'Nobody has worked these yet. Start with the ones that have the most people mapped.' },
];
const PAGE = 10;

const ui = { book: 'mine', shown: {} };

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
    <h1>Queue</h1>
    <p class="lede">Your book, in the order to work it. Warmest first, then the ones that went quiet, then the ones nobody has started.</p>
    <div class="seg" role="group" aria-label="Whose accounts">
      <button type="button" data-book="mine" class="${ui.book === 'mine' ? 'on' : ''}" aria-pressed="${ui.book === 'mine'}">My book</button>
      <button type="button" data-book="all" class="${ui.book === 'all' ? 'on' : ''}" aria-pressed="${ui.book === 'all'}">All accounts</button>
    </div>
    <div class="progress" title="${doneCount} of ${inBook.length} accounts done today"><span style="width:${inBook.length ? (doneCount / inBook.length) * 100 : 0}%"></span></div>
    <div class="summary"><b>${intent} showing intent</b> · ${moved} moved · ${toSequence} people still to sequence · out of ${people.toLocaleString()} in ${ui.book === 'mine' ? 'your book' : 'all accounts'}</div>
    ${search && !matches.length ? '<div class="empty-view">Nothing in this view matches your search.</div>' : ''}
    ${SECTIONS.map((s) => section(s, matches, mem)).join('')}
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
    mem.done[b.dataset.done] = isoDate(new Date());
    save(mem);
    redraw();
  }));
  el.querySelectorAll('[data-undo]').forEach((b) => b.addEventListener('click', () => {
    delete mem.done[b.dataset.undo];
    save(mem);
    redraw();
  }));
  el.querySelectorAll('[data-snooze]').forEach((s) => s.addEventListener('change', () => {
    if (!s.value) return;
    mem.snoozed[s.dataset.snooze] = s.value;
    save(mem);
    toast(`Snoozed for ${s.options[s.selectedIndex].text.toLowerCase()}`);
    redraw();
  }));
  el.querySelectorAll('[data-unsnooze]').forEach((b) => b.addEventListener('click', () => {
    inBook.filter((a) => a.kind === b.dataset.unsnooze).forEach((a) => delete mem.snoozed[a.id]);
    save(mem);
    redraw();
  }));
  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    toast(`${b.dataset.act}: ${b.dataset.who} (sample data, not sent to HubSpot)`);
  }));
}

function section(s, accounts, mem) {
  const all = accounts.filter((a) => a.kind === s.kind).sort((a, b) => (b.points + (b.drop || 0)) - (a.points + (a.drop || 0)));
  if (!all.length) return '';
  const snoozed = all.filter((a) => mem.snoozed[a.id]);
  const live = all.filter((a) => !mem.snoozed[a.id]);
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

function card(a, i, mem) {
  const p = a.people[0];
  const done = mem.done[a.id];
  const right = a.kind === 'quiet'
    ? `<span class="chip outline">Re-engage${a.wasQualified ? ' · was qualified' : ''}</span>`
    : `<span class="badge ${a.stage}">${a.stage}</span><span class="pts">${a.points} pts</span>`;

  const chips = [
    a.unsequenced ? `<span class="chip amber">${a.unsequenced} of ${a.people.length} mapped people not in a recent sequence</span>` : '',
    a.emptySeats ? `<span class="chip dashed">${a.emptySeats} committee seat${a.emptySeats > 1 ? 's' : ''} still empty</span>` : '',
  ].join('');

  return `
    <article class="qcard ${a.kind === 'quiet' ? 'quiet' : ''} ${i === 0 && a.kind === 'intent' && !done ? 'first' : ''} ${done ? 'done' : ''}">
      <div class="qtop">
        <span class="num">${i + 1}</span>
        <a class="acct" href="#/gtm/cells">${a.name}</a>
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
            ? `<span class="done-note">Marked done</span> <button class="link-btn" type="button" data-undo="${a.id}">Undo</button>`
            : `
            <button class="btn" type="button" data-act="Call" data-who="${p.name}">Call</button>
            <button class="btn" type="button" data-act="Enrolled in email sequence" data-who="${p.name}">Email sequence${p.lastEmail ? ` <span class="sub">last enrolled ${fmtDate(p.lastEmail)}</span>` : ''}</button>
            ${p.linkedin
              ? `<button class="btn" type="button" data-act="Enrolled in LinkedIn sequence" data-who="${p.name}">LinkedIn sequence${p.lastLinkedin ? ` <span class="sub">last enrolled ${fmtDate(p.lastLinkedin)}</span>` : ''}</button>`
              : `<button class="btn" type="button" data-act="Looking up LinkedIn" data-who="${p.name}">Find LinkedIn</button>`}
            <button class="btn" type="button" data-act="Opened record" data-who="${p.name}">Open</button>
            <button class="btn ${i === 0 && a.kind === 'intent' ? 'dark' : ''}" type="button" data-done="${a.id}">Done</button>
            <select class="select small" data-snooze="${a.id}" aria-label="Snooze ${a.name}">
              <option value="">Snooze…</option>
              <option value="1">1 day</option>
              <option value="3">3 days</option>
              <option value="7">1 week</option>
              <option value="14">2 weeks</option>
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
    if (!lines.length && !delta) return '<p>Scored above Unaware with nothing specific to point at. Worth a look before calling.</p>';
    return `${delta}${lines.length ? `<ul>${lines.join('')}</ul>` : ''}`;
  }
  if (a.kind === 'quiet') {
    const tags = a.dropTags.map((t) => `<span class="chip amber">${t}</span>`).join(' and ');
    return `
      <p>Was ${a.wasStage}, ${a.wasPoints} pts, ${a.wasDaysAgo} days ago</p>
      <p><b>−${a.drop} points</b> in the last 14 days, gone quiet on ${tags} ${a.wasStage} → ${a.stage}</p>`;
  }
  return '<p>No visits or replies yet. Nobody here is in a sequence.</p>';
}
