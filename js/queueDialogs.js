import { slotById, fmtDate } from './data.js';
import { rng } from './rng.js';
import { SCORING, pointsFor } from './points.js';
import { titleCase } from './titleCase.js';

// The pop-ups behind the Queue's buttons: Call, Email sequence, LinkedIn, Snooze and points,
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
// wide makes room for a table; side opens it on the right, like the company panel; go is the label on the Continue button.
export function openDialog({ title, who, body, onContinue, wide = false, side = false, go = 'Continue' }) {
  const dlg = document.createElement('dialog');
  dlg.className = `q-dialog${wide ? ' wide' : ''}${side ? ' side' : ''}`;
  dlg.setAttribute('aria-labelledby', 'q-dialog-title');
  dlg.innerHTML = `
    <form method="dialog">
      <div class="q-head">
        <div><h2 id="q-dialog-title">${titleCase(title)}</h2><p class="q-who">${who}</p></div>
        <button class="q-close" type="button" aria-label="Close">×</button>
      </div>
      ${body}
      <div class="q-foot">
        ${onContinue ? `<button class="btn" type="button" data-cancel>Cancel</button>
        <button class="btn dark" type="submit" disabled>${go}</button>` : '<button class="btn dark" type="button" data-cancel>Close</button>'}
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

// Three campaigns that fit: by the person's role, by what the account is doing, and by practice area.
function campaignsFor(a, p, channel) {
  const slot = slotById(p.slotId);
  const situation = {
    intent: { name: 'Showing Intent Follow-up', why: 'They have shown intent recently' },
    quiet: { name: 'Went Quiet Reengagement', why: 'They showed intent before and have gone quiet' },
    cold: { name: 'First Touch', why: 'Nobody has worked this account yet' },
  }[a.kind];
  const suffix = channel === 'email' ? 'Automated Sequence' : `- ${a.owner}`;
  return [
    { name: channel === 'email' ? slot.email : slot.linkedin, why: `Matches their role: ${slot.label.toLowerCase()}` },
    { name: `${situation.name} ${suffix}`, why: situation.why },
    { name: `${a.area} ${suffix}`, why: `Matches their practice area: ${a.area.toLowerCase()}` },
  ];
}

const CHANNELS = {
  linkedin: {
    title: 'LinkedIn',
    note: "Find their LinkedIn, add them to a HeyReach sequence that sends the connection request and follow-ups for you, or write one message yourself. Select an option, then click Continue. All changes will be auto-updated on HubSpot.",
  },
  email: {
    title: 'Email Campaign',
    note: "Here are the email sequences you can enroll this law firm in. These are three email campaigns currently running that fit your prospect's situation. Select the campaign, then click Continue to have them enrolled. All changes will be auto-updated on HubSpot.",
  },
};

// onContinue gets what was picked: { kind, name } where kind is 'find', 'campaign', 'email', 'inmail'
// or 'connect', and the message text for the last three.
export function openCampaigns(channel, a, p, onContinue) {
  const campaigns = campaignsFor(a, p, channel).map((x) => ({ kind: 'campaign', ...x }));
  const groups = channel === 'email'
    ? [{ items: [...campaigns, { kind: 'email', name: 'Personalized email', why: 'Write a few notes, and generate one email just for this person' }] }]
    : [
      { label: 'Find', items: [{ kind: 'find', name: 'Find LinkedIn', why: p.linkedin ? 'Their profile is on file. Look it up again to check it is still current, and update HubSpot.' : 'We don’t have their profile yet. Look it up with Clay and add it to HubSpot.' }] },
      { label: 'Connect in a sequence', items: campaigns.map((x) => ({ ...x, name: `${x.name}`, why: `${x.why}. HeyReach sends the connection request, then the follow-ups.` })) },
      { label: 'Write a direct message', items: [
        { kind: 'inmail', name: 'InMail', why: 'A message with a subject line, sent even if you are not connected' },
        { kind: 'connect', name: 'Connection request', why: 'A short note sent with the request, up to 300 characters' },
      ] },
    ];
  const note = channel === 'linkedin' && !p.linkedin
    ? `${CHANNELS.linkedin.note} We don’t have their profile yet, so a sequence or message looks it up first.`
    : CHANNELS[channel].note;
  pickCampaign(channel, `${p.name}, ${p.title} · ${a.name}`, note, groups, onContinue, { a, p });
}

/* ---------- A personalized email for one person ---------- */
// kind is what is being written: an email, an InMail or a connection request.
const WORD = { email: 'email', inmail: 'InMail', connect: 'connection request' };
const CONNECT_MAX = 300;

// SAMPLE DATA: what we know about the person lately, made up but the same every time for each person.
const PAGES = ['pricing page', 'demand engine page', 'medical records page', 'case study library', 'intake page'];
const TOPICS = ['how long medical records requests take', 'getting demand letters out faster', 'what AI is changing in personal injury practice', 'their firm’s caseload growth this quarter', 'keeping clients updated through a long case'];
const SOURCES = [['website', 'From their website visits'], ['job', 'From their job change'], ['linkedin', 'From their LinkedIn post']];

function factsFor(a, p) {
  const r = rng(`personal-${p.id}`);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const visit = 1 + Math.floor(r() * 9);
  const posted = 2 + Math.floor(r() * 12);
  const page = pick(PAGES);
  const topic = pick(TOPICS);
  const when = visit === 1 ? 'yesterday' : `${visit} days ago`;
  const area = a.area.toLowerCase();
  // idea is the suggestion shown to the GTM lead; line is what goes in the message when they pick it.
  return {
    website: { idea: `Someone from ${a.name} looked at our ${page} ${when}. You could ask what they were hoping to find there.`, line: `I noticed someone from ${a.name} spent time on our ${page} ${when}.` },
    job: { idea: `They are new in their role as ${p.title}. You could congratulate them and offer what other firms handling ${area} change in their first 90 days.`, line: `Congratulations on your new role as ${p.title} at ${a.name}.` },
    linkedin: { idea: `They posted on LinkedIn about ${topic}. You could reply with what we see across firms handling ${area}.`, line: `I enjoyed your LinkedIn post from ${posted} days ago about ${topic}.` },
  };
}

// The GTM lead's notes and feedback, read line by line. A line that asks for a change in style changes the
// style; "mention ..." or any other line is said in the email. Later lines win over earlier ones.
const SOURCE_WORDS = { website: /website|visit|page/, job: /job|role|promot/, linkedin: /linkedin|post/ };
// Notes are written about the lead, but the email speaks to them.
const toYou = (t) => t.replace(/\btheir\b/gi, 'your').replace(/\bthey're\b/gi, 'you’re').replace(/\bthey\b/gi, 'you').replace(/\bthem\b/gi, 'you');
const sentence = (t) => { const s = toYou(t.trim().replace(/\s+/g, ' ')); return s ? s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.') : ''; };

function readNotes(text, style) {
  for (const raw of text.split(/\n|;/)) {
    const line = raw.trim();
    const l = line.toLowerCase();
    if (!line) continue;
    let m;
    if ((m = l.match(/^(?:don'?t|do not|no|remove|drop|skip)\s+(?:mention\s+)?(?:the\s+)?(.+)/)) && Object.values(SOURCE_WORDS).some((w) => w.test(m[1]))) {
      for (const [k, w] of Object.entries(SOURCE_WORDS)) if (w.test(m[1])) { style.drop.add(k); style.applied.push(`Left out the ${k === 'job' ? 'job change' : k === 'linkedin' ? 'LinkedIn post' : 'website visit'}`); }
    } else if (/\b(short|shorter|brief|concise|cut|tighter)\b/.test(l)) { style.length = 'short'; style.applied.push('Shorter'); }
    else if (/\b(longer|more detail|expand|elaborate)\b/.test(l)) { style.length = 'long'; style.applied.push('Longer'); }
    else if (/\b(formal|professional)\b/.test(l)) { style.tone = 'formal'; style.applied.push('More formal'); }
    else if (/\b(casual|friendly|friendlier|warm|warmer|informal|relaxed)\b/.test(l)) { style.tone = 'friendly'; style.applied.push('Friendlier'); }
    else if (/\b(no (cta|ask)|no call to action)\b/.test(l)) { style.cta = 'none'; style.applied.push('No ask at the end'); }
    else if (/\b(no (call|meeting)|soft(er)? ask|don'?t ask for a (call|meeting)|less pushy)\b/.test(l)) { style.cta = 'soft'; style.applied.push('A softer ask'); }
    else if ((m = line.match(/^(?:please\s+)?(?:mention|talk about|bring up|include|add|say)\s+(?:that\s+)?(.+)/i))) { style.points.push(sentence(`I also wanted to mention ${m[1].trim()}`)); style.applied.push(`Added: ${m[1].trim()}`); }
    else if (/^(make|keep|be|write|sound|use|change|rewrite|try)\b/.test(l)) style.skipped.push(line);
    else { style.points.push(sentence(line)); style.applied.push(`Added: ${line}`); }
  }
  return style;
}

function writeEmail(a, p, sources, notes, feedback, kind) {
  // A connection request has room for a few lines only, so it starts short and asks to connect.
  const style = { tone: '', length: kind === 'connect' ? 'short' : '', cta: kind === 'connect' ? 'connect' : 'meeting', points: [], drop: new Set(), applied: [], skipped: [] };
  readNotes(notes, style);
  style.applied = []; // only feedback is listed as a change
  style.skipped = [];
  for (const f of feedback) readNotes(f, style);
  const facts = factsFor(a, p);
  const named = !/^(Lead|Person)\b/.test(p.name);
  const first = p.name.split(' ')[0];
  const hello = style.tone === 'formal' ? (named ? `Dear ${first},` : 'Hello,') : style.tone === 'friendly' ? `Hey ${named ? first : 'there'},` : `Hi ${named ? first : 'there'},`;
  const opening = SOURCES.map(([k]) => k).filter((k) => sources.has(k) && !style.drop.has(k)).map((k) => facts[k].line);
  const why = style.tone === 'friendly'
    ? `Lots of firms handling ${a.area.toLowerCase()} are looking for ways to spend less time chasing medical records and more time on their cases.`
    : `Many firms handling ${a.area.toLowerCase()} want to move cases from intake to demand faster, without adding staff.`;
  const more = `Finch handles intake, medical records, treatment histories, and the demand engine in one place, for a flat fee per case, so the team can take on more cases.`;
  const ask = {
    meeting: style.tone === 'formal' ? `Would you be open to a 15-minute call to review how ${a.name} handles cases today?` : `Would a 15-minute look at how Finch could save ${a.name} time on each case be useful?`,
    soft: `If it would help, I can send a short case study from a firm like ${a.name}. No call needed.`,
    connect: `I’d be glad to connect and share what we see across firms handling ${a.area.toLowerCase()}.`,
    none: '',
  }[style.cta];
  const body = [
    opening.join(' '),
    style.length === 'short' ? '' : why,
    style.length === 'long' ? more : '',
    style.points.join(' '),
    ask,
  ].filter(Boolean);
  if (!body.length) body.push(why);
  const sign = style.tone === 'formal' ? 'Best regards,' : style.tone === 'friendly' ? 'Thanks,' : 'Best,';
  // LinkedIn already shows who sent it, so an InMail or a request has no sign-off.
  const end = kind === 'email' ? [`${sign}\n${a.owner}`] : [];
  // An InMail has a subject line, as the first line of the box.
  const subject = kind === 'inmail' ? [`Subject: More time for ${a.name}’s cases`] : [];
  // A request keeps to one paragraph so it fits.
  const join = kind === 'connect' ? ' ' : '\n\n';
  const text = kind === 'connect' ? `${hello} ${body.join(' ')}` : [...subject, hello, ...body, ...end].join(join);
  return { text, applied: style.applied, skipped: style.skipped };
}

const personalHtml = (a, p) => `
  <div class="q-personal" hidden>
    <div class="q-ideas" role="group" aria-labelledby="q-ideas-title">
      <p class="q-field" id="q-ideas-title">Ideas to start from <small>Pick any that fit, or none</small></p>
      ${SOURCES.map(([k, l]) => `<button type="button" class="q-idea" data-idea="${k}" aria-pressed="false"><span>${l}</span>${factsFor(a, p)[k].idea}</button>`).join('')}
    </div>
    <label class="q-field">Notes and instructions
      <textarea class="q-input q-notes" rows="3" placeholder="A few quick lines: what to say, what to leave out, and how it should sound. For example: mention their webinar next week. Keep it short."></textarea>
    </label>
    <button class="btn dark q-generate" type="button">Generate</button>
    <div class="q-draft" hidden>
      <label class="q-field"><span data-draft-label>Message</span>
        <textarea class="q-input q-text" rows="10"></textarea>
      </label>
      <p class="q-count" hidden></p>
      <p class="q-applied" aria-live="polite"></p>
      <div class="q-feedback">
        <input class="q-input" type="text" placeholder="Feedback, for example: make it friendlier, or don’t ask for a call" aria-label="Feedback on the message" />
        <button class="btn" type="button" data-regen>Regenerate</button>
      </div>
    </div>
    <small class="q-hint"></small>
  </div>`;

// groups are the choices, in sections with an optional label. Each item has a kind, a name and why it
// fits. An item whose kind is 'email', 'inmail' or 'connect' opens a box to write one message for person
// ({ a, p }). onContinue gets the item picked and the message text.
function pickCampaign(channel, who, note, groups, onContinue, person = null) {
  const items = groups.flatMap((g) => g.items);
  const writes = (x) => Boolean(x && WORD[x.kind]);
  let picked = null;
  let i = 0;
  const { dlg, ready } = openDialog({
    title: CHANNELS[channel].title,
    who,
    body: `
      <p class="q-note">${note}</p>
      ${groups.map((g) => `
      <fieldset class="q-options">${g.label ? `<legend class="q-field q-group">${titleCase(g.label)}</legend>` : '<legend class="sr">Campaign</legend>'}
        ${g.items.map((x) => option('campaign', i++, x.name, x.why)).join('')}
      </fieldset>`).join('')}
      ${person && items.some(writes) ? personalHtml(person.a, person.p) : ''}`,
    onContinue: () => onContinue(picked, writes(picked) ? text.value.trim() : ''),
  });
  const box = dlg.querySelector('.q-personal');
  const text = dlg.querySelector('.q-text');
  const count = dlg.querySelector('.q-count');
  const tooLong = () => picked?.kind === 'connect' && text.value.trim().length > CONNECT_MAX;
  const check = () => {
    if (count) {
      count.hidden = picked?.kind !== 'connect';
      count.textContent = `${text.value.trim().length} of ${CONNECT_MAX} characters${tooLong() ? '. Too long for a connection request, so shorten it.' : ''}`;
      count.classList.toggle('over', tooLong());
    }
    ready(writes(picked) ? Boolean(text.value.trim()) && !tooLong() : Boolean(picked));
  };
  let generate = () => {};
  dlg.addEventListener('change', (e) => {
    if (e.target.name !== 'campaign') return;
    const was = picked;
    picked = items[e.target.value];
    if (box) {
      box.hidden = !writes(picked);
      if (writes(picked)) {
        const word = WORD[picked.kind];
        dlg.querySelector('.q-generate').textContent = `Generate ${word}`;
        dlg.querySelector('[data-draft-label]').textContent = word[0].toUpperCase() + word.slice(1);
        dlg.querySelector('.q-feedback input').setAttribute('aria-label', `Feedback on the ${word}`);
        dlg.querySelector('.q-hint').textContent = `Sample data. The facts about the person are made up, and this prototype writes the ${word} from a template, not an AI model. Check it before you send.`;
        text.rows = picked.kind === 'connect' ? 5 : 10;
        // Switching between InMail and a request rewrites what was there for the new one.
        if (writes(was) && was.kind !== picked.kind && !dlg.querySelector('.q-draft').hidden) generate();
        if (!writes(was)) dlg.querySelector('.q-notes').focus();
      }
    }
    check();
  });
  if (!box) return;

  let feedback = [];
  const notes = dlg.querySelector('.q-notes');
  const input = dlg.querySelector('.q-feedback input');
  const applied = dlg.querySelector('.q-applied');
  generate = () => {
    const sources = new Set([...dlg.querySelectorAll('.q-idea[aria-pressed="true"]')].map((x) => x.dataset.idea));
    const out = writeEmail(person.a, person.p, sources, notes.value, feedback, picked.kind);
    text.value = out.text;
    dlg.querySelector('.q-draft').hidden = false;
    applied.textContent = [
      out.applied.length ? `Changed: ${out.applied.join(' · ')}` : '',
      out.skipped.length ? `Not changed, so edit it yourself: ${out.skipped.join(' · ')}` : '',
    ].filter(Boolean).join('. ');
    check();
  };
  dlg.querySelectorAll('.q-idea').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
  dlg.querySelector('.q-generate').addEventListener('click', () => { feedback = []; generate(); });
  const regenerate = () => { if (input.value.trim()) feedback.push(input.value.trim()); input.value = ''; generate(); input.focus(); };
  dlg.querySelector('[data-regen]').addEventListener('click', regenerate);
  // Enter in the feedback bar regenerates instead of sending the form.
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); regenerate(); } });
  text.addEventListener('input', check);
}

/* ---------- One rep's weekly run ---------- */
// Campaigns for many people at once, so they go by what the accounts are doing.
const runCampaigns = (rep, channel) => {
  const suffix = channel === 'email' ? 'Automated Sequence' : `- ${rep.name}`;
  return [
    { name: `Showing Intent Follow-up ${suffix}`, why: 'For accounts that have shown intent recently' },
    { name: `Went Quiet Reengagement ${suffix}`, why: 'For accounts that showed intent before and have gone quiet' },
    { name: `First Touch ${suffix}`, why: 'For accounts nobody has worked yet' },
  ];
};

// rep has a name, whether the run is on, next week's list size, and for email and linkedin what was
// sent, the weekly limit and when people were last enrolled. linkedin is null without a sender.
// onEnroll gets the channel and the campaign picked; onAccounts opens My Accounts; onSwitch turns the run on or off.
export function openRun(rep, { onEnroll, onAccounts, onSwitch }) {
  const section = (title, fact, detail, button) => `
    <section class="q-run">
      <div><h3>${titleCase(title)}</h3><p><b>${fact}</b></p>${detail ? `<small>${detail}</small>` : ''}</div>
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
      [{ items: runCampaigns(rep, key) }], (item) => onEnroll(key, item.name));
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
// 'linkedin', 'email' (HubSpot) or 'call'.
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
        <button class="btn" type="button" data-do="linkedin">LinkedIn</button>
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
      <p class="q-note">You will be cold calling this law firm. Choose how to call from the following options. When you click Continue, we will pull the call information from your Granola or Sybill.</p>
      <fieldset class="q-options"><legend class="sr">Call From</legend>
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
