import { CONTACTS, ACCOUNTS, SLOTS, INDUSTRIES, SIZES, slotById } from './data.js';

const ui = { slot: SLOTS[0].id, industry: '', size: '', limit: 50, open: null };

export function renderCells(el, { search, toast }) {
  const slot = slotById(ui.slot);
  const rows = CONTACTS.filter((c) => {
    const a = ACCOUNTS.find((x) => x.id === c.accountId);
    return c.slotId === ui.slot
      && (!ui.industry || a.industry === ui.industry)
      && (!ui.size || a.size === ui.size)
      && (!search || c.name.toLowerCase().includes(search) || c.company.toLowerCase().includes(search) || c.title.toLowerCase().includes(search));
  }).sort((x, y) => (x.stage === 'Unaware') - (y.stage === 'Unaware') || x.company.localeCompare(y.company, undefined, { numeric: true }));

  const opt = (v, label, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;

  el.innerHTML = `
    <h1>Cells</h1>
    <p class="lede">One persona slot, one industry group, one size band. The people it is for, with the message behind the fold.</p>
    <div class="filters">
      <select class="select" data-f="slot" aria-label="Persona slot">${SLOTS.map((s) => opt(s.id, s.label, ui.slot)).join('')}</select>
      <select class="select" data-f="industry" aria-label="Industry">${opt('', 'All industries', ui.industry)}${INDUSTRIES.map((i) => opt(i, i, ui.industry)).join('')}</select>
      <select class="select" data-f="size" aria-label="Company size">${opt('', 'All sizes', ui.size)}${SIZES.map((s) => opt(s, s, ui.size)).join('')}</select>
      <button class="btn" type="button" data-export>Export CSV</button>
      <button class="btn" type="button" disabled title="Connect HubSpot to create lists">Create HubSpot list</button>
    </div>

    <details class="message">
      <summary>
        <span class="caret" aria-hidden="true">▶</span>
        <strong>Message for this cell</strong>
        <span class="worked">Worked with Email <u>${slot.email}</u> · LinkedIn <u>${slot.linkedin}</u></span>
      </summary>
      <div class="body">${slot.message}</div>
    </details>

    <div class="count">${rows.length.toLocaleString()} matching contact${rows.length === 1 ? '' : 's'}</div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Title</th><th>Company</th><th>Stage</th><th>Slot</th><th>Record</th></tr></thead>
        <tbody>
          ${rows.length ? rows.slice(0, ui.limit).map((c) => row(c, slot)).join('') : '<tr><td colspan="6" class="empty-row">No contacts in this cell.</td></tr>'}
        </tbody>
      </table>
      ${rows.length > ui.limit ? `<div class="table-foot"><button class="btn" type="button" data-more>Show ${Math.min(50, rows.length - ui.limit)} more</button></div>` : ''}
    </div>
  `;

  const redraw = () => renderCells(el, { search, toast });
  el.querySelectorAll('[data-f]').forEach((s) => s.addEventListener('change', () => {
    ui[s.dataset.f] = s.value;
    ui.limit = 50;
    ui.open = null;
    redraw();
  }));
  el.querySelector('[data-more]')?.addEventListener('click', () => { ui.limit += 50; redraw(); });
  el.querySelectorAll('[data-who]').forEach((b) => b.addEventListener('click', () => {
    ui.open = ui.open === b.dataset.who ? null : b.dataset.who;
    redraw();
  }));
  el.querySelectorAll('[data-record]').forEach((b) => b.addEventListener('click', () => toast('HubSpot is not connected yet, so there is no record to open')));
  el.querySelector('[data-export]').addEventListener('click', () => exportCsv(rows, slot));
}

function row(c, slot) {
  const a = ACCOUNTS.find((x) => x.id === c.accountId);
  return `
    <tr>
      <td>${c.name}</td>
      <td>${c.title}</td>
      <td class="company">${c.company}</td>
      <td><span class="badge ${c.stage}">${c.stage}</span></td>
      <td>
        <button class="who-link" type="button" data-who="${c.id}" aria-expanded="${ui.open === c.id}">Who holds it</button>
        ${ui.open === c.id ? `<span class="who-pop">${slot.label} at ${c.company} is held by ${a.owner}</span>` : ''}
      </td>
      <td><button class="who-link record" type="button" data-record style="color:var(--text);text-decoration:none;font-size:16px;">HubSpot</button></td>
    </tr>`;
}

function exportCsv(rows, slot) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['Name', 'Title', 'Company', 'Stage', 'Slot'].join(',')]
    .concat(rows.map((c) => [c.name, c.title, c.company, c.stage, slot.label].map(esc).join(',')));
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `cell-${slot.id}.csv` });
  link.click();
  URL.revokeObjectURL(url);
}
