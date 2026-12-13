import { committee } from './data.js';
import { companyLink } from './companyPanel.js';

export const STAGE_RANK = { Hot: 0, Engaged: 1, Aware: 2, Unaware: 3 };

export function stageHtml(a) {
  return `<span class="stage-cell"><span class="badge ${a.stage}">${a.stage}</span><span class="pts">${a.points}</span></span>`;
}

export function committeeHtml(a) {
  return `<span class="committee">${committee(a).map((r) => {
    if (r.state === 'filled') return `<span class="role filled" title="${r.name}">${r.short}</span>`;
    if (r.state === 'fallback') return `<span class="role fallback" title="${r.name}, closest title we have">${r.short} · fallback</span>`;
    return `<span class="role gap" title="No ${r.name} found">${r.short} · gap</span>`;
  }).join('')}</span>`;
}

export function activityText(a) {
  if (!a.activity) return null;
  const d = a.activity.daysAgo;
  return `${a.activity.what} ${d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`}`;
}

// Short label for why a past evaluation stopped.
export function historyShort(h) {
  if (h.lost.includes('Ghosted')) return 'Ghosted';
  if (h.lost.includes('Nurture')) return 'Nurture';
  return 'Lost, SDR';
}

export function historyHtml(a) {
  if (!a.history) return '<span class="dash">—</span>';
  return `<span class="history"><span class="chip grey tiny">${historyShort(a.history)}</span><span class="sub">${a.history.furthest}</span></span>`;
}

export function howBuilt(text) {
  return `<details class="how"><summary><span class="caret" aria-hidden="true">▶</span> How this list is built</summary><p>${text}</p></details>`;
}

export function companyCell(a) {
  return `<span class="co"><b>${companyLink(a.name)}</b><span>${a.domain}</span></span>`;
}

export function matchesSearch(a, search) {
  if (!search) return true;
  return a.name.toLowerCase().includes(search) || a.domain.includes(search) || a.people.some((p) => p.name.toLowerCase().includes(search));
}

export async function downloadCsv(filename, header, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const text = [header.map(esc).join(',')].concat(rows.map((r) => r.map(esc).join(','))).join('\n');
  // The published page saves files through Claude, which may ask first.
  if (window.claude?.use) {
    const downloads = await window.claude.use('downloads');
    await downloads?.save({ filename, data: new Blob([text], { type: 'text/csv' }) }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}
