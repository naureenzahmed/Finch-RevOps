// The table of contents at the top right of every page, inside the "Why this is built" section.
// It is built from the section titles (h2) on the page, so it never needs updating by hand. Put
// data-toc="Name" on anything else that should be listed; the titles inside it are then left out.
// A subtitle (h3) with data-toc is indented under the title before it.

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function sections(main) {
  return [...main.querySelectorAll('h2, [data-toc]')]
    .filter((el) => !el.closest('.why, dialog') && !el.parentElement.closest('[data-toc]') && el.offsetParent)
    .map((el) => ({ el, label: el.dataset.toc || el.textContent.trim() }))
    .map((s) => ({ ...s, id: slug(s.label) }));
}

// Links look like #sales-queue-went-quiet: the page's own address, then the section.
const pageHash = () => document.querySelector('.nav a.active')?.getAttribute('href');

function goTo({ el }) {
  const fold = el.closest('details');
  if (fold) fold.open = true;
  // Scroll to the top of the section's box when this is its first title, so the box isn't cut off.
  const box = el.closest('section, details, .card');
  const target = box && box.querySelector('h2, h3, [data-toc]') === el ? box : el;
  target.style.scrollMarginTop = '20px';
  target.scrollIntoView({ block: 'start' });
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1; // so the keyboard carries on from here
  el.focus({ preventScroll: true });
}

function fill(root) {
  const nav = root.querySelector('.why .toc');
  if (!nav) return;
  const base = pageHash();
  const list = sections(root.querySelector('.main'));
  const key = list.map((s) => s.id).join();
  if (nav.dataset.key === key) return;
  nav.dataset.key = key;
  nav.hidden = !list.length;
  nav.querySelector('ul').replaceChildren(...list.map((s) => {
    const li = document.createElement('li');
    if (s.el.matches('h3')) li.className = 'toc-sub';
    const a = document.createElement('a');
    a.href = `${base}-${s.id}`;
    a.textContent = s.label;
    li.append(a);
    return li;
  }));
}

// Opens the section named in the address. Returns false if it doesn't name one.
export function openSection() {
  const main = document.querySelector('.main');
  const found = main && sections(main).find((s) => location.hash === `${pageHash()}-${s.id}`);
  if (found) goTo(found);
  return Boolean(found);
}

// Call once. Pages redraw themselves, for example while searching, so this keeps the list in step.
export function bindToc(root) {
  new MutationObserver(() => fill(root)).observe(root, { childList: true, subtree: true });
  root.addEventListener('click', (e) => {
    const a = e.target.closest('.toc a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const found = sections(root.querySelector('.main')).find((s) => a.getAttribute('href') === `${pageHash()}-${s.id}`);
    if (!found) return;
    // Changes the address without redrawing the page, which would lose filters and searches.
    try { history.replaceState(null, '', a.getAttribute('href')); } catch { /* not allowed in some embedded pages */ }
    goTo(found);
  });
}

// The floating "Go to the top" button in index.html, which is on every page but hidden at the very top.
export function bindToTop() {
  const btn = document.getElementById('to-top');
  const show = () => { btn.hidden = window.scrollY < 2; };
  window.addEventListener('scroll', show, { passive: true });
  show();
  btn.addEventListener('click', () => {
    // The address may still name a section, so a refresh would go back down to it.
    const page = pageHash();
    if (page && location.hash.startsWith(`${page}-`)) {
      try { history.replaceState(null, '', page); } catch { /* not allowed in some embedded pages */ }
    }
    window.scrollTo(0, 0);
  });
}
