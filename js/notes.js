// The Notes box under every page, shared by the whole site. Notes save as you
// type and are kept in this browser only, one set per page.

const key = (page) => `revops.notes.${page}`;

function load(page) {
  try { return localStorage.getItem(key(page)) || ''; } catch { return ''; }
}
function save(page, text) {
  try { localStorage.setItem(key(page), text); return true; } catch { return false; }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function notesHtml(page) {
  return `
    <section class="notes" aria-labelledby="notes-title-${page}">
      <div class="notes-head">
        <h2 id="notes-title-${page}">Notes</h2>
        <span class="notes-status" aria-live="polite"></span>
      </div>
      <textarea class="notes-text" rows="3" placeholder="Add notes for this page…" aria-labelledby="notes-title-${page}">${esc(load(page))}</textarea>
    </section>`;
}

export function bindNotes(root, page) {
  const box = root.querySelector('.notes');
  if (!box) return;
  const text = box.querySelector('.notes-text');
  const status = box.querySelector('.notes-status');
  let t = null;

  const grow = () => { text.style.height = 'auto'; text.style.height = `${Math.max(text.scrollHeight, 72)}px`; };
  grow();

  text.addEventListener('input', () => {
    grow();
    status.textContent = 'Saving…';
    clearTimeout(t);
    t = setTimeout(() => {
      status.textContent = save(page, text.value) ? 'Saved' : 'Not saved: browser storage is off';
    }, 400);
  });
}
