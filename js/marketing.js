import { ACCOUNTS, REPS, TODAY, fmtDate, isoDate } from './data.js';
import { FIRST, LAST, history } from './history.js';
import { allMeetings } from './meetings.js';
import { createPeriod, dayNumber, bars } from './period.js';
import { pointsFor } from './points.js';
import { rng } from './rng.js';
import { load } from './store.js';
import { companyLink } from './companyPanel.js';
import { downloadCsv, stageHtml } from './shared.js';
import { whyHtml } from './why.js';
import { titleCase } from './titleCase.js';

// The Marketing pages: Socials Engagement, Ad Campaigns, Landing Page Interactions, and Conferences & External Events.
// Post interactions and page visits are the ones in history.js, and meetings are the ones in meetings.js, so
// they match Performance and the Priority Lead List.
// SAMPLE DATA: which post, page or campaign each one belongs to, the ad spend, and every event are made up.

const PAGE = 15;
const LAST_DAY = dayNumber(LAST);
// The first three pages share one time period, so moving between them compares the same days.
const period = createPeriod({ storeKey: 'finch-revops-marketing', today: LAST, first: FIRST, start: 'd90' });
const ui = { event: '' };

const int = (v) => Math.round(v).toLocaleString('en-US');
const money = (v) => `$${int(v)}`;
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : 'N/A');
const plural = (n, one, many = `${one}s`) => `${int(n)} ${n === 1 ? one : many}`;
const dateOf = (day) => new Date(day * 86400000 + 43200000);
const total = (list, of) => list.reduce((s, x) => s + of(x), 0);
const firmsIn = (list) => new Set(list.map((e) => e.account)).size;
const weighted = (r, list) => { let x = r() * total(list, (t) => t[1]); return (list.find((t) => (x -= t[1]) < 0) || list[0])[0]; };
const inPeriod = (list) => { const [from, to] = period.range().map(dayNumber); return list.filter((e) => e.day >= from && e.day <= to); };
// Discovery meetings by what earned them, the same as in the chart on Performance.
const meetingsFrom = (...sources) => inPeriod(allMeetings(load()).filter((m) => m.type === 'discovery' && sources.includes(m.source)));

/* ---------- Parts the pages share ---------- */

const stats = (list) => `<div class="stat-row wp-stats mk-stats">${list.map(([label, value, note]) => `<div class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></div>`).join('')}</div>`;

// columns are [name, value for a row, 'text' if it is words].
function table(first, rows, columns, none) {
  return `
    <div class="table-wrap"><table class="data">
      <thead><tr><th>${first}</th>${columns.map(([name, , kind]) => `<th class="${kind ? '' : 'r'}">${name}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((row) => `<tr><td>${row.name}</td>${columns.map(([, of, kind]) => `<td class="${kind ? '' : 'r'}">${of(row)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${columns.length + 1}">${none}</td></tr>`}</tbody>
    </table></div>`;
}

function chart(list, label) {
  const { per, list: cols } = bars(period.range());
  const values = cols.map(({ range: [from, to] }) => list.filter((e) => e.day >= dayNumber(from) && e.day <= dayNumber(to)).length);
  const W = 1600, H = 300, L = 10, T = 30, B = 32;
  const max = Math.max(1, ...values);
  const slot = (W - L * 2) / cols.length;
  const width = Math.min(72, slot * 0.6);
  return `
    <div class="mk-chart"><h3>${titleCase(`${label} by ${per}`)}</h3>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label} by ${per.toLowerCase()}: ${cols.map((c, i) => `${c.label} ${values[i]}`).join(', ')}">
        <line x1="${L}" x2="${W - L}" y1="${H - B}" y2="${H - B}" class="pf-grid-line"/>
        ${cols.map((c, i) => {
          const x = L + slot * i + slot / 2;
          const h = (values[i] / max) * (H - T - B);
          return `<rect x="${x - width / 2}" y="${H - B - h}" width="${width}" height="${h}" rx="3" class="mk-bar"/>
          <text x="${x}" y="${H - B - h - 7}" text-anchor="middle" class="pf-bar-val">${values[i]}</text>
          <text x="${x}" y="${H - 8}" text-anchor="middle" class="pf-axis">${c.label}</text>`;
        }).join('')}
      </svg>
    </div>`;
}

const group = (list, key, names) => names.map((name) => ({ name, list: list.filter((e) => e[key] === name) })).sort((a, b) => b.list.length - a.list.length);

// The law firms behind the numbers, the most active first.
function firmRows(list) {
  const by = new Map();
  for (const e of list) by.set(e.account, [...(by.get(e.account) || []), e]);
  return [...by].map(([account, events]) => ({ name: companyLink(account.name), account, list: events, last: Math.max(...events.map((e) => e.day)) }))
    .sort((a, b) => b.list.length - a.list.length || b.account.points - a.account.points);
}
const firmColumns = (what) => [
  ['Stage', (f) => stageHtml(f.account), 'text'],
  [what, (f) => int(f.list.length)],
  ['Most recent', (f) => fmtDate(dateOf(f.last)), 'text'],
  ['GTM lead', (f) => f.account.owner, 'text'],
];
const firmsSection = (title, desc, rows, what, extra = []) => `
    <div class="sq-head"><h2 class="h2">${titleCase(title)}</h2><button class="btn" type="button" data-csv>Export CSV</button></div>
    <p class="section-desc">${desc}</p>
    ${table('Law firm', rows.slice(0, PAGE), [...firmColumns(what).slice(0, 2), ...extra, ...firmColumns(what).slice(2)], 'No law firms in this period.')}
    ${rows.length > PAGE ? `<p class="mx-foot">Showing the ${PAGE} most active of ${int(rows.length)} law firms. Export the CSV for all of them.</p>` : ''}`;

// A page with the time period buttons. body returns { html, csv } and is drawn again for every new period.
function periodPage(el, label, why, body) {
  el.innerHTML = `<h1>${label}</h1>${whyHtml(why)}${period.view()}<div data-body></div>`;
  const box = el.querySelector('[data-body]');
  let csv;
  const draw = () => { const b = body(); box.innerHTML = b.html; csv = b.csv; };
  box.addEventListener('click', (e) => { if (e.target.closest('[data-csv]')) downloadCsv(...csv()); });
  period.bind(el, draw);
  draw();
}
const firmCsv = (name, rows, what) => () => [`${name}-${period.range().join('-to-')}.csv`, ['Law firm', 'Stage', 'Points', what, 'Most recent', 'GTM lead'],
  rows.map((f) => [f.account.name, f.account.stage, f.account.points, f.list.length, isoDate(dateOf(f.last)), f.account.owner])];

/* ---------- Socials Engagement ---------- */

const PLATFORMS = [['LinkedIn', 60], ['Instagram', 14], ['Facebook', 12], ['YouTube', 9], ['X', 5]];
const POSTS = [['Case studies', 32], ['Product demos', 22], ['Tips for law firms', 24], ['Webinar clips', 13], ['Team and company news', 9]];
const REACTIONS = [['Liked', 62], ['Commented', 16], ['Shared', 9], ['Clicked the link', 13]];

let socials;
const socialEvents = () => (socials ??= history().flatMap(({ account, events }) => {
  const r = rng(`socials-${account.name}`);
  return events.filter((e) => e.what === 'social').map((e) => ({ account, day: e.day, platform: weighted(r, PLATFORMS), post: weighted(r, POSTS), reaction: weighted(r, REACTIONS) }));
}));

export function renderSocials(el) {
  periodPage(el, 'Socials Engagement', 'marketing-socials', () => {
    const list = inPeriod(socialEvents());
    const rows = firmRows(list);
    const booked = meetingsFrom('Social media').length;
    const deep = list.filter((e) => e.reaction !== 'Liked').length;
    const columns = [
      ['Interactions', (g) => int(g.list.length)],
      ['Law firms', (g) => int(firmsIn(g.list))],
      ...REACTIONS.map(([name]) => [name, (g) => int(g.list.filter((e) => e.reaction === name).length)]),
    ];
    return {
      csv: firmCsv('socials-engagement', rows, 'Interactions'),
      html: `
    ${stats([
      ['Interactions with our posts', int(list.length), 'From law firms in our accounts'],
      ['Law firms engaging', int(rows.length), `${pct(rows.length, ACCOUNTS.length)} of our accounts`],
      ['More than a like', pct(deep, list.length), `${int(deep)} commented, shared, or clicked`],
      ['Discovery meetings earned', int(booked), 'Earned by social media'],
    ])}
    ${chart(list, 'Interactions')}
    <h2 class="h2 q-h">By Platform</h2>
    <p class="section-desc">Where law firms interact with us, and what they do there.</p>
    ${table('Platform', group(list, 'platform', PLATFORMS.map(([n]) => n)), columns)}
    <h2 class="h2 q-h">By Type of Post</h2>
    <p class="section-desc">What we post about, by how much law firms interact with it.</p>
    ${table('Type of post', group(list, 'post', POSTS.map(([n]) => n)), columns)}
    ${firmsSection('Most engaged law firms', 'Who to reach out to while our posts are fresh in their mind.', rows, 'Interactions')}
    <p class="mx-foot">Sample data. These are the same interactions as in the Analysis Table on Performance.</p>`,
    };
  });
}

/* ---------- Ad Campaigns ---------- */

// Google Ads campaigns: name, who it is for, a day's budget, what a click costs, clicks per 100 times shown, and its share of the meetings.
const CAMPAIGNS = [
  { name: 'Pre-litigation services search', aim: 'Firms with no in-house team', budget: 95, click: 11, rate: 4.1, share: 34 },
  { name: 'Demand engine search', aim: 'Firms that write their own demands', budget: 80, click: 12.5, rate: 3.6, share: 26 },
  { name: 'Finch brand search', aim: 'People already looking for us', budget: 25, click: 2.4, rate: 14, share: 22 },
  { name: 'Referral partner search', aim: 'Firms with more cases than attorneys', budget: 40, click: 9, rate: 3.1, share: 11 },
  { name: 'Website visitors display', aim: 'Firms that visited and left', budget: 30, click: 3.2, rate: 0.7, share: 7 },
];

let spent;
const adDays = () => (spent ??= CAMPAIGNS.map((c) => {
  const r = rng(`ads-${c.name}`);
  return Array.from({ length: LAST_DAY - dayNumber(FIRST) + 1 }, (_, i) => {
    const day = dayNumber(FIRST) + i;
    const weekend = [0, 6].includes(dateOf(day).getUTCDay());
    const clicks = Math.round((c.budget / c.click) * (weekend ? 0.4 : 1.1) * (0.7 + r() * 0.6));
    return { day, clicks, cost: clicks * c.click * (0.9 + r() * 0.2), shown: Math.round((clicks / c.rate) * 100 * (0.85 + r() * 0.3)) };
  });
}));

export function renderAds(el) {
  periodPage(el, 'Ad Campaigns', 'marketing-ads', () => {
    const booked = meetingsFrom('Google Ads').map((m) => ({ ...m, campaign: weighted(rng(`ad-${m.company}`), CAMPAIGNS.map((c) => [c.name, c.share])) }));
    const rows = CAMPAIGNS.map((c, i) => {
      const days = inPeriod(adDays()[i]);
      return { ...c, cost: total(days, (d) => d.cost), clicks: total(days, (d) => d.clicks), shown: total(days, (d) => d.shown), booked: booked.filter((m) => m.campaign === c.name).length };
    }).sort((a, b) => b.cost - a.cost);
    const all = { name: '<b>Total</b>', aim: '', ...Object.fromEntries(['cost', 'clicks', 'shown', 'booked'].map((k) => [k, total(rows, (c) => c[k])])) };
    const each = (c) => (c.booked ? money(c.cost / c.booked) : 'N/A');
    const met = [...booked].sort((a, b) => b.day - a.day);
    return {
      csv: () => [`ad-campaigns-${period.range().join('-to-')}.csv`, ['Campaign', 'Aimed at', 'Spend', 'Times shown', 'Clicks', 'Discovery meetings', 'Cost per meeting'],
        rows.map((c) => [c.name, c.aim, Math.round(c.cost), c.shown, c.clicks, c.booked, c.booked ? Math.round(c.cost / c.booked) : 'N/A'])],
      html: `
    ${stats([
      ['Spend', money(all.cost), `Across ${CAMPAIGNS.length} Google Ads campaigns`],
      ['Clicks', int(all.clicks), `${money(all.clicks ? all.cost / all.clicks : 0)} each, on average`],
      ['Discovery meetings earned', int(all.booked), 'Earned by Google Ads'],
      ['Cost per meeting', each(all), all.booked ? 'Spend divided by discovery meetings' : 'No meetings in this period'],
    ])}
    <div class="sq-head"><h2 class="h2">Campaigns</h2><button class="btn" type="button" data-csv>Export CSV</button></div>
    <p class="section-desc">What each campaign costs and the meetings it brings in.</p>
    ${table('Campaign', [...rows, all], [
      ['Aimed at', (c) => c.aim, 'text'],
      ['Spend', (c) => money(c.cost)],
      ['Times shown', (c) => int(c.shown)],
      ['Clicks', (c) => int(c.clicks)],
      ['Click rate', (c) => (c.shown ? `${((c.clicks / c.shown) * 100).toFixed(1)}%` : 'N/A')],
      ['Discovery meetings', (c) => int(c.booked)],
      ['Cost per meeting', each],
    ])}
    <h2 class="h2 q-h">Law Firms That Booked from an Ad</h2>
    <p class="section-desc">Every discovery meeting Google Ads earned in this period, newest first.</p>
    ${table('Law firm', met.map((m) => ({ ...m, name: companyLink(m.company) })), [
      ['Campaign', (m) => m.campaign, 'text'],
      ['Booked on', (m) => fmtDate(dateOf(m.day)), 'text'],
      ['GTM lead', (m) => m.book || 'Client in Revenue Operations', 'text'],
    ], 'No meetings from ads in this period.')}
    <p class="mx-foot">Sample data. The meetings are the ones earned by Google Ads on Performance. Spend, clicks, and which campaign earned each meeting are made up until Google Ads is connected.</p>`,
    };
  });
}

/* ---------- Landing Page Interactions ---------- */

// high marks the pages that count as a high-intent view on the Priority Lead List.
const LANDING = [
  { name: 'Pricing', high: true, weight: 60 },
  { name: 'Website signup page', high: true, weight: 40 },
  { name: 'Home page', weight: 30 },
  { name: 'Pre-litigation services', weight: 22 },
  { name: 'Demand engine', weight: 18 },
  { name: 'Case studies', weight: 14 },
  { name: 'Referral partners', weight: 9 },
  { name: 'Webinar signup', weight: 7 },
];
const pagesOf = (high) => LANDING.filter((p) => Boolean(p.high) === high).map((p) => [p.name, p.weight]);
const HIGH = new Set(LANDING.filter((p) => p.high).map((p) => p.name));

let visits;
const visitEvents = () => (visits ??= history().flatMap(({ account, events }) => {
  const r = rng(`landing-${account.name}`);
  const mine = events.filter((e) => e.what === 'visits').sort((a, b) => b.day - a.day);
  // The last 30 days follow what the Priority Lead List says about the firm: its high-intent views, and the
  // visits over 10 seconds that earned it points.
  const recent = account.kind === 'intent' ? mine.filter((e) => e.day > LAST_DAY - 30) : [];
  const stayed = recent.length ? pointsFor(account, account.points).page : 0;
  return mine.map((e, i) => {
    const known = i < recent.length;
    const high = known ? i < account.highIntent : r() < 0.2;
    return { account, day: e.day, page: weighted(r, pagesOf(high)), stayed: known ? i < stayed : r() < 0.55 };
  });
}));

export function renderLanding(el) {
  periodPage(el, 'Landing Page Interactions', 'marketing-landing', () => {
    const list = inPeriod(visitEvents());
    const rows = firmRows(list);
    const stayed = list.filter((e) => e.stayed).length;
    const high = list.filter((e) => HIGH.has(e.page));
    const booked = meetingsFrom('Website visit', 'Website signup page').length;
    return {
      csv: firmCsv('landing-page-interactions', rows, 'Visits'),
      html: `
    ${stats([
      ['Visits', int(list.length), `From ${plural(rows.length, 'law firm')} in our accounts`],
      ['Stayed over 10 seconds', pct(stayed, list.length), `${int(stayed)} visits, worth 3 points each`],
      ['High-intent views', int(high.length), `Pricing and signup pages, ${plural(firmsIn(high), 'law firm')}`],
      ['Discovery meetings earned', int(booked), 'Earned by a website visit or signup'],
    ])}
    ${chart(list, 'Visits')}
    <h2 class="h2 q-h">By Page</h2>
    <p class="section-desc">Which pages law firms open, and which ones hold their attention.</p>
    ${table('Page', group(list, 'page', LANDING.map((p) => p.name)).map((g) => ({ ...g, label: g.name, name: `${g.name}${HIGH.has(g.name) ? ' <span class="chip teal tiny">High intent</span>' : ''}` })), [
      ['Visits', (g) => int(g.list.length)],
      ['Law firms', (g) => int(firmsIn(g.list))],
      ['Over 10 seconds', (g) => int(g.list.filter((e) => e.stayed).length)],
      ['Share that stayed', (g) => pct(g.list.filter((e) => e.stayed).length, g.list.length)],
    ])}
    ${firmsSection('Law firms visiting most', 'Who is looking at us, so we can reach out while they are interested.', rows, 'Visits', [['High-intent views', (f) => int(f.list.filter((e) => HIGH.has(e.page)).length)]])}
    <p class="mx-foot">Sample data. These are the same visits as on the Priority Lead List and in the Analysis Table on Performance.</p>`,
    };
  });
}

/* ---------- Conferences & External Events ---------- */

// SAMPLE EVENTS: add real ones here. in is days from today, below zero for events that have happened.
const CONFERENCE = 'Conference';
const EVENTS = [
  { name: 'Trial lawyers annual conference', kind: CONFERENCE, place: 'Dallas, Texas', in: -160, cost: 14500, going: 3, met: 26 },
  { name: 'Law firm operations conference', kind: CONFERENCE, place: 'Atlanta, Georgia', in: -72, cost: 9800, going: 2, met: 17 },
  { name: 'Personal injury law conference', kind: CONFERENCE, place: 'Las Vegas, Nevada', in: -34, cost: 18200, going: 4, met: 31 },
  { name: 'Mass torts conference', kind: CONFERENCE, place: 'Miami, Florida', in: 41, cost: 16000, going: 3 },
  { name: 'Legal technology conference', kind: CONFERENCE, place: 'Chicago, Illinois', in: 83, cost: 12500, going: 2 },
  { name: 'Managing partner dinner', kind: 'Dinner', place: 'Houston, Texas', in: -118, cost: 3200, going: 2, met: 9 },
  { name: 'Bar association evening', kind: 'Networking', place: 'Los Angeles, California', in: -51, cost: 1500, going: 1, met: 12 },
  { name: 'Pre-litigation roundtable', kind: 'Roundtable', place: 'Online', in: -20, cost: 600, going: 2, met: 14 },
  { name: 'Managing partner dinner', kind: 'Dinner', place: 'New York, New York', in: 27, cost: 3600, going: 2 },
  { name: 'Demand writing workshop', kind: 'Workshop', place: 'Online', in: 48, cost: 800, going: 2 },
];

const OUTREACH = new Set(['dials', 'emails', 'linkedin']);
let events;
function allEvents() {
  if (events) return events;
  const seen = new Map(history().map((h) => [h.account, h.events]));
  events = EVENTS.map((e, i) => {
    const r = rng(`event-${e.name}-${e.place}`);
    const day = LAST_DAY + e.in;
    const start = Math.floor(r() * REPS.length);
    const team = Array.from({ length: e.going }, (_, k) => REPS[(start + k) % REPS.length]);
    const firms = new Set();
    while (firms.size < (e.met || 0)) firms.add(ACCOUNTS[Math.floor(r() * ACCOUNTS.length)]);
    // Followed up means any call, email or LinkedIn sequence since, from history.js.
    const met = [...firms].map((account) => ({ account, followed: seen.get(account).some((x) => OUTREACH.has(x.what) && x.day > day) }));
    return { ...e, id: String(i), day, team, met, past: e.in < 0, title: `${e.name}, ${e.place.split(',')[0]}` };
  });
  return events;
}

function eventTables(list, what) {
  const when = ['Date', (e) => fmtDate(dateOf(e.day)), 'text'];
  const shared = [['Where', (e) => e.place, 'text'], when, ['Who is going', (e) => e.team.join(', '), 'text']];
  const kind = what === 'conferences' ? [] : [['Type', (e) => e.kind, 'text']];
  return `
    <h3 class="h2">Coming Up</h3>
    ${table('Event', list.filter((e) => !e.past).sort((a, b) => a.day - b.day), [...kind, ...shared, ['Budget', (e) => money(e.cost)]], `No ${what} coming up.`)}
    <h3 class="h2 mk-past">Already Happened</h3>
    ${table('Event', list.filter((e) => e.past).sort((a, b) => b.day - a.day), [...kind, ['Where', (e) => e.place, 'text'], when, ['Cost', (e) => money(e.cost)],
      ['Law firms met', (e) => int(e.met.length)], ['Cost per law firm', (e) => money(e.cost / e.met.length)], ['Followed up', (e) => pct(e.met.filter((m) => m.followed).length, e.met.length)]], `No past ${what}.`)}`;
}

export function renderEvents(el) {
  const list = allEvents();
  const past = list.filter((e) => e.past).sort((a, b) => b.day - a.day);
  const next = list.filter((e) => !e.past).sort((a, b) => a.day - b.day);
  const met = past.flatMap((e) => e.met.map((m) => ({ ...m, event: e, name: companyLink(m.account.name) })));
  const followed = met.filter((m) => m.followed).length;
  const cost = total(past, (e) => e.cost);
  // Whoever is still waiting for us comes first, then the most points.
  const shown = met.filter((m) => !ui.event || m.event.id === ui.event).sort((a, b) => a.followed - b.followed || b.account.points - a.account.points);
  const unique = new Set(met.map((m) => m.account)).size;
  el.innerHTML = `
    <h1>Conferences &amp; External Events</h1>
    ${whyHtml('marketing-events')}
    ${stats([
      ['Coming up', plural(next.length, 'event'), next.length ? `Next: ${next[0].title}, ${fmtDate(dateOf(next[0].day))}` : 'Nothing planned'],
      ['Law firms met', int(unique), `At ${plural(past.length, 'event')} so far`],
      ['Followed up', pct(followed, met.length), `${int(met.length - followed)} still waiting to hear from us`],
      ['Cost per law firm', money(cost / unique), `${money(cost)} spent so far`],
    ])}
    <h2 class="h2 q-h">Conferences</h2>
    <p class="section-desc">Industry conferences we attend or sponsor.</p>
    ${eventTables(list.filter((e) => e.kind === CONFERENCE), 'conferences')}
    <h2 class="h2 q-h mk-second">External Events</h2>
    <p class="section-desc">Dinners, roundtables, workshops, and networking outside of conferences.</p>
    ${eventTables(list.filter((e) => e.kind !== CONFERENCE), 'external events')}
    <h2 class="h2 q-h mk-second">Law Firms We Met</h2>
    <p class="section-desc">The ones nobody has followed up with yet come first.</p>
    <div class="q-filters">
      <label class="q-filter"><span>Event</span>
        <select class="select small-sq" data-event><option value="">All events</option>${past.map((e) => `<option value="${e.id}" ${e.id === ui.event ? 'selected' : ''}>${e.title}</option>`).join('')}</select></label>
      <button class="btn" type="button" data-csv>Export CSV</button>
    </div>
    ${table('Law firm', shown.slice(0, PAGE), [
      ['Met at', (m) => m.event.title, 'text'],
      ['Stage', (m) => stageHtml(m.account), 'text'],
      ['Followed up', (m) => (m.followed ? 'Yes' : '<span class="chip bad tiny">Not yet</span>'), 'text'],
      ['GTM lead', (m) => m.account.owner, 'text'],
    ])}
    ${shown.length > PAGE ? `<p class="mx-foot">Showing ${PAGE} of ${int(shown.length)}. Export the CSV for all of them.</p>` : ''}
    <p class="mx-foot">Sample data. The events are made up. Followed up means we called, emailed, or messaged the law firm on LinkedIn after the event, from the same activity as on Performance.</p>`;
  el.querySelector('[data-event]').addEventListener('change', (e) => { ui.event = e.target.value; renderEvents(el); el.querySelector('[data-event]').focus({ preventScroll: true }); });
  el.querySelector('[data-csv]').addEventListener('click', () => downloadCsv(`law-firms-met-${isoDate(TODAY)}.csv`, ['Law firm', 'Met at', 'Date', 'Stage', 'Followed up', 'GTM lead'],
    shown.map((m) => [m.account.name, m.event.title, isoDate(dateOf(m.event.day)), m.account.stage, m.followed ? 'Yes' : 'Not yet', m.account.owner])));
}
