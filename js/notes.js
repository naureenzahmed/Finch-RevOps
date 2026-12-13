// The Notes boxes inside the home page cards. Notes save as you type and are
// kept in this browser only, one set per card.

const key = (page) => `revops.notes.${page}`;

// starting is what the box says until someone edits it. Notes cleared on purpose stay empty.
function load(page, starting) {
  try { return localStorage.getItem(key(page)) ?? starting; } catch { return starting; }
}
function save(page, text) {
  try { localStorage.setItem(key(page), text); return true; } catch { return false; }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function notesHtml(page, extraClass = '', starting = '') {
  return `
    <section class="notes ${extraClass}" data-notes="${page}" aria-labelledby="notes-title-${page}">
      <div class="notes-head">
        <h2 id="notes-title-${page}">Notes</h2>
        <span class="notes-status" aria-live="polite"></span>
      </div>
      <textarea class="notes-text" rows="3" placeholder="Add notes for this page…" aria-labelledby="notes-title-${page}">${esc(load(page, starting))}</textarea>
    </section>`;
}

export function bindNotes(root, page) {
  const box = root.querySelector(`[data-notes="${page}"]`);
  if (!box) return;
  const text = box.querySelector('.notes-text');
  const status = box.querySelector('.notes-status');
  let t = null;

  // Fit the text, borders included, and fit it again once the web font has arrived.
  const grow = () => {
    text.style.height = 'auto';
    text.style.height = `${Math.max(text.scrollHeight + text.offsetHeight - text.clientHeight, 72)}px`;
  };
  grow();
  document.fonts.ready.then(grow);
  // And again when the page changes width. Only the width counts, so dragging the box taller still works.
  let width = text.offsetWidth;
  new ResizeObserver(() => {
    if (text.offsetWidth === width) return;
    width = text.offsetWidth;
    grow();
  }).observe(text);

  text.addEventListener('input', () => {
    grow();
    status.textContent = 'Saving…';
    clearTimeout(t);
    t = setTimeout(() => {
      status.textContent = save(page, text.value) ? 'Saved' : 'Not saved: browser storage is off';
    }, 400);
  });
}
