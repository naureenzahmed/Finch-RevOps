export const DECK_ICON = '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="17" height="12" rx="2"/><path d="M6 3.5h15a2 2 0 0 1 2 2V15"/><path d="M11.5 18v4M8 22h7"/></svg>';
export const LOGO = '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M9 21c-3-4-2-12 4-16"/><path d="M5 17c0-5 3-10 9-12"/><path d="M13 22c4-1 9-7 8-15-3 2-6 6-7 11"/></svg>';
export const REVENUE_ICON = '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 21h20"/><path d="M6 17v-5M11 17V8M16 17v-7M21 17V5"/></svg>';

// The top-level pages, offered in the page switcher.
const PAGES = [
  { key: 'home', label: 'Home', href: '#/home', icon: LOGO },
  { key: 'gtm', label: 'GTM Intelligence', href: '#/gtm/queue', icon: LOGO },
  { key: 'deck', label: 'Deck Builder', href: '#/deck', icon: DECK_ICON },
  { key: 'revenue', label: 'Revenue Operations', href: 'revenue-ops/#/home', icon: REVENUE_ICON },
];

// The Finch logo for the top left corner of every page. It always leads to the home page.
export function siteLogo(base = '') {
  return `<a class="site-logo" href="${base}#/home"><img src="${base}img/finch-logo.jpg" width="399" height="86" alt="Finch home" /></a>`;
}

// A dropdown that names the current page and lists the others to jump to.
// base is the path back to the site root, for pages that live in their own folder.
export function pageSwitcher(current, base = '') {
  const cur = PAGES.find((p) => p.key === current);
  return `
    <div class="switcher">
      <button class="brand switcher-btn" type="button" aria-haspopup="true" aria-expanded="false">
        ${cur.icon}<span>${cur.label}</span><span class="caret" aria-hidden="true">▾</span>
      </button>
      <div class="switcher-menu" role="menu" hidden>
        ${PAGES.map((p) => `
          <a role="menuitem" href="${base}${p.href}" class="${p.key === current ? 'active' : ''}" ${p.key === current ? 'aria-current="page"' : ''}>
            ${p.icon}<span>${p.label}</span>
          </a>`).join('')}
      </div>
    </div>`;
}

export function wireSwitcher(root) {
  const btn = root.querySelector('.switcher-btn');
  const menu = root.querySelector('.switcher-menu');
  if (!btn) return;
  const set = (open) => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(menu.hidden); });
  menu.addEventListener('click', () => set(false));
}

// Close any open switcher on an outside click or Escape. Registered once, since pages re-render.
function closeSwitcher(focus) {
  const menu = document.querySelector('.switcher-menu');
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  const btn = document.querySelector('.switcher-btn');
  btn.setAttribute('aria-expanded', 'false');
  if (focus) btn.focus();
}
document.addEventListener('click', (e) => { if (!e.target.closest('.switcher')) closeSwitcher(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSwitcher(true); });
