import { REPS, TODAY, isoDate } from './data.js';
import { daysBack } from './deals.js';
import { downloadCsv } from './shared.js';
import { JOURNEY } from './funnel.js';
import { openTestStore } from './testStore.js';
import { titleCase } from './titleCase.js';

// "Log of tests and results" on Performance: what we tried to get more deals from one stage to the next.
// before and after are [law firms, how many moved on], without and with the change.
// A test with no end date is still running.

const TODAY_ISO = isoDate(TODAY);
const ago = (days) => isoDate(daysBack(days));

// SAMPLE DATA: made up tests, until the team adds its own. The law firms in each one are never more than the
// charts on this page show for the same dates.
const SAMPLES = {
  'sample-1': { name: 'Standard contract terms with online signing', stage: 'Contract review', owner: REPS[2], start: ago(22), end: '', before: [4, 2], after: [4, 3], learned: 'Still collecting results.' },
  'sample-2': { name: 'One-page savings estimate before we ask for a meeting', stage: 'SQL', owner: REPS[0], start: ago(85), end: ago(39), before: [27, 7], after: [26, 14], learned: 'Every GTM lead now sends the estimate first.' },
  'sample-3': { name: 'Security documents sent ahead of the security meeting', stage: 'Discovery meeting', owner: REPS[3], start: ago(127), end: ago(53), before: [14, 6], after: [15, 9], learned: 'It looks promising, so we will run it again with more law firms.' },
  'sample-4': { name: 'LinkedIn message first instead of an email', stage: 'SQL', owner: REPS[1], start: ago(183), end: ago(137), before: [28, 5], after: [29, 6], learned: 'The order did not matter, so each GTM lead can choose.' },
  'sample-5': { name: 'Longer signup form that asks about caseload', stage: 'MQL', owner: REPS[1], start: ago(239), end: ago(193), before: [66, 31], after: [64, 18], learned: 'We went back to the short form and ask about caseload on the call.' },
  'sample-6': { name: 'Same-day call to every new MQL', stage: 'MQL', owner: REPS[0], start: ago(309), end: ago(263), before: [62, 15], after: [60, 26], learned: 'New MQLs are now called the day they come in.' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FROM = JOURNEY.slice(0, -1);
const step = (stage) => `${stage} to ${JOURNEY[JOURNEY.indexOf(stage) + 1]}`;
const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d);
const nice = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
const share = ([n, moved]) => (n ? moved / n : null);
const pct = (v) => (v === null ? 'None yet' : `${Math.round(v * 100)}%`);

// Whatever was saved, in the shape the page expects.
function clean(t) {
  const pair = (p) => { const n = Math.max(0, Math.floor(Number(p?.[0]) || 0)); return [n, Math.min(n, Math.max(0, Math.floor(Number(p?.[1]) || 0)))]; };
  return { name: String(t.name || 'Untitled test'), stage: FROM.includes(t.stage) ? t.stage : FROM[0], owner: String(t.owner || ''), start: isDay(t.start) ? t.start : TODAY_ISO, end: isDay(t.end) ? t.end : '', before: pair(t.before), after: pair(t.after), learned: String(t.learned || '') };
}

// A test only counts as working, or as making it worse, when a difference this big would happen by luck
// less than 1 time in 20 (a two-sided test of the two percentages). Below 20 law firms a side it is too early.
const RESULTS = { running: ['Still running', 'wp-new'], worked: ['It worked', 'wp-forward'], worse: ['It made it worse', 'wp-back'], close: ['Too close to call', 'grey'] };
export function resultOf(t) {
  if (!t.end || t.end > TODAY_ISO) return 'running';
  const [[n1, x1], [n2, x2]] = [t.before, t.after];
  if (Math.min(n1, n2) < 20) return 'close';
  const all = (x1 + x2) / (n1 + n2);
  const spread = Math.sqrt(all * (1 - all) * (1 / n1 + 1 / n2));
  const z = spread ? (x2 / n2 - x1 / n1) / spread : 0;
  return z >= 1.96 ? 'worked' : z <= -1.96 ? 'worse' : 'close';
}

let store;
let now = { saved: {}, state: 'loading' };
let host = null;

function tests() {
  return Object.entries({ ...SAMPLES, ...now.saved })
    .filter(([, t]) => t && !t.removed)
    .map(([id, t]) => ({ id, ...clean(t) }))
    .sort((x, y) => (resultOf(y) === 'running') - (resultOf(x) === 'running') || y.start.localeCompare(x.start));
}

function change(t) {
  const [a, b] = [share(t.before), share(t.after)];
  if (a === null || b === null) return '<span class="dash">None yet</span>';
  const d = Math.round(b * 100) - Math.round(a * 100);
  return `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)} ${Math.abs(d) === 1 ? 'point' : 'points'}`;
}

const side = (p) => `${pct(share(p))}${p[0] ? `<span class="tl-sub">${p[1]} of ${p[0]}</span>` : ''}`;

function draw() {
  if (!host?.isConnected) return;
  const list = tests();
  const can = now.state === 'ready';
  const count = (k) => list.filter((t) => resultOf(t) === k).length;
  const message = { loading: 'Loading the tests your team has saved.', readonly: 'You can look at the log but not change it.', offline: 'The saved tests could not be loaded, so only the sample tests are shown. Refresh the page to try again.' }[now.state];
  host.innerHTML = `
    <div class="tl-head">
      <p>${list.length} ${list.length === 1 ? 'test' : 'tests'}: ${count('worked')} worked, ${count('worse')} made it worse, ${count('close')} too close to call, and ${count('running')} still running</p>
      <div><button class="btn btn-small" type="button" data-csv>Export CSV</button> <button class="btn btn-small dark" type="button" data-add ${can ? '' : 'disabled'}>Add a test</button></div>
    </div>
    ${message ? `<p class="section-desc" role="status">${message}</p>` : ''}
    <div class="table-wrap">
      <table class="data tl-table">
        <thead><tr><th>What we tested</th><th>To move more deals from</th><th>Dates</th><th class="r">Without it</th><th class="r">With it</th><th class="r">Change</th><th>Result</th><th>What we learned</th><th><span class="sr">Edit</span></th></tr></thead>
        <tbody>${list.map((t) => { const [label, cls] = RESULTS[resultOf(t)]; return `
          <tr><td><b class="tl-name">${esc(t.name)}</b><span class="tl-sub">${esc(t.owner) || 'No owner'}</span></td><td>${step(t.stage)}</td>
            <td class="tl-dates">${nice(t.start)}<span class="tl-sub">${t.end ? `to ${nice(t.end)}` : 'No end date yet'}</span></td>
            <td class="r">${side(t.before)}</td><td class="r">${side(t.after)}</td><td class="r">${change(t)}</td>
            <td><span class="chip tiny nowrap ${cls}">${label}</span></td><td class="tl-learned">${esc(t.learned) || '<span class="dash">None yet</span>'}</td>
            <td><button class="btn mini" type="button" data-edit="${esc(t.id)}" aria-label="Edit ${esc(t.name)}" ${can ? '' : 'disabled'}>Edit</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="empty-row">None yet</td></tr>'}
        </tbody>
      </table>
    </div>`;
  host.querySelector('[data-add]').addEventListener('click', () => openTest());
  host.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openTest(tests().find((t) => t.id === b.dataset.edit))));
  host.querySelector('[data-csv]').addEventListener('click', () => downloadCsv(`tests-${TODAY_ISO}.csv`,
    ['Test', 'Stages', 'Owner', 'Start', 'End', 'Law firms without it', 'Moved on without it', 'Law firms with it', 'Moved on with it', 'Result', 'What we learned'],
    tests().map((t) => [t.name, step(t.stage), t.owner, t.start, t.end || 'Still running', ...t.before, ...t.after, RESULTS[resultOf(t)][0], t.learned])));
}

// The pop-up for adding a test, or for editing or removing one.
function openTest(t) {
  const v = t || { name: '', stage: 'SQL', owner: REPS[0], start: TODAY_ISO, end: '', before: ['', ''], after: ['', ''], learned: '' };
  const options = (list, on, label = (x) => x) => list.map((x) => `<option value="${esc(x)}" ${x === on ? 'selected' : ''}>${esc(label(x))}</option>`).join('');
  const owners = v.owner && !REPS.includes(v.owner) ? [v.owner, ...REPS] : REPS;
  const pair = (key, title, p) => `
    <fieldset><legend>${titleCase(title)}</legend>
      <label>Law firms<input class="q-input" type="number" min="0" step="1" name="${key}N" value="${p[0]}" /></label>
      <label>Moved to the next stage<input class="q-input" type="number" min="0" step="1" name="${key}X" value="${p[1]}" /></label></fieldset>`;
  const dlg = document.createElement('dialog');
  dlg.className = 'q-dialog';
  dlg.setAttribute('aria-labelledby', 'tl-title');
  dlg.innerHTML = `
    <form method="dialog" class="tl-form">
      <div class="q-head"><h2 id="tl-title">${t ? 'Edit the Test' : 'Add a Test'}</h2><button class="q-close" type="button" aria-label="Close">×</button></div>
      <label>What we are testing<input class="q-input" name="name" required maxlength="140" value="${esc(v.name)}" /></label>
      <div class="tl-two">
        <label>To move more deals from<select class="select small-sq" name="stage">${options(FROM, v.stage, step)}</select></label>
        <label>Owner<select class="select small-sq" name="owner">${options(owners, v.owner)}</select></label>
        <label>Start date<input class="q-input" type="date" name="start" required value="${v.start}" /></label>
        <label>End date, empty while it runs<input class="q-input" type="date" name="end" value="${v.end}" /></label>
      </div>
      ${pair('before', 'Without the change', v.before)}
      ${pair('after', 'With the change', v.after)}
      <label>What we learned<textarea class="q-input" name="learned" rows="3" maxlength="500">${esc(v.learned)}</textarea></label>
      <p class="tl-error" role="alert"></p>
      <div class="q-foot">${t ? '<button class="btn tl-remove" type="button">Remove</button>' : ''}<button class="btn" type="button" data-cancel>Cancel</button><button class="btn dark" type="submit">Save</button></div>
    </form>`;
  document.body.appendChild(dlg);
  const form = dlg.querySelector('form');
  const error = dlg.querySelector('.tl-error');
  const gone = () => { window.removeEventListener('hashchange', close); dlg.remove(); };
  const close = () => { dlg.close(); gone(); };
  const save = async (test) => {
    const buttons = [...form.querySelectorAll('.q-foot button')];
    buttons.forEach((b) => { b.disabled = true; });
    try { await store.save(t?.id || `t${Date.now()}${Math.random().toString(36).slice(2, 6)}`, test); close(); } catch {
      error.textContent = 'It could not be saved. Please try again.';
      buttons.forEach((b) => { b.disabled = false; });
    }
  };
  dlg.querySelector('.q-close').addEventListener('click', close);
  dlg.querySelector('[data-cancel]').addEventListener('click', close);
  window.addEventListener('hashchange', close);
  dlg.addEventListener('close', gone);
  // Removing takes a second click, so it never happens by accident.
  dlg.querySelector('.tl-remove')?.addEventListener('click', (e) => {
    if (e.currentTarget.dataset.sure) { save({ removed: true }); return; }
    e.currentTarget.dataset.sure = '1';
    e.currentTarget.textContent = 'Click again to remove';
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const problem = !f.name.trim() ? 'Please say what you are testing.'
      : f.end && f.end < f.start ? 'The end date is before the start date.'
      : Number(f.beforeX) > Number(f.beforeN) || Number(f.afterX) > Number(f.afterN) ? 'More law firms moved on than there were. Please check the numbers.' : '';
    error.textContent = problem;
    if (!problem) save(clean({ ...f, name: f.name.trim(), learned: f.learned.trim(), before: [f.beforeN, f.beforeX], after: [f.afterN, f.afterX] }));
  });
  dlg.showModal();
}

// Puts the log in this element, and keeps it up to date with what the team saves.
export function bindTestLog(el) {
  host = el;
  store ||= openTestStore((next) => { now = next; draw(); });
  draw();
}
