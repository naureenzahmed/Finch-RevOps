// Pages, in order. Each one shows only its title for now.
const PAGES = {
  home: { label: 'Home' },
  overview: { label: 'Overview Metrics' },
  funnel: { label: 'Planned Sales Funnel' },
  targetAccounts: { label: 'High Target Accounts' },
  pipeline: { label: 'Pipeline Interest' },
  leads: { label: 'Leads List' },
  outbound: { label: 'Outbound' },
};

const HOUSE_ICON = '<svg class="house-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.2 10 3.5l7 5.7"/><path d="M5 8v8.5h3.8v-4.6h2.4v4.6H15V8"/></svg>';
const FOLDER_ICON = '<svg class="folder-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.5 3.5A1.5 1.5 0 0 1 3 2h3.2c.4 0 .78.16 1.06.44L8.4 3.6H13A1.5 1.5 0 0 1 14.5 5.1V12.5A1.5 1.5 0 0 1 13 14H3a1.5 1.5 0 0 1-1.5-1.5v-9Z"/></svg>';

function currentRoute() {
  const hash = location.hash.replace('#/', '').split('?')[0];
  return PAGES[hash] ? hash : 'home';
}

function rerender() {
  const route = currentRoute();
  renderHeader(route);
  document.getElementById('app-page').innerHTML = `<div class="page-title">${route === 'home' ? 'Finch RevOps' : PAGES[route].label}</div>`;
  window.scrollTo(0, 0);
}

// Header: page name, a Menu with every page, and Previous / Next buttons.
function renderHeader(route) {
  const header = document.getElementById('app-header');
  const keys = Object.keys(PAGES);
  const i = keys.indexOf(route);
  const prev = keys[i - 1];
  const next = keys[(i + 1) % keys.length];
  const icon = (key) => (key === 'home' ? HOUSE_ICON : FOLDER_ICON);
  const step = (key, dir) => `
    <a class="step-btn step-${dir}" href="#/${key}" aria-label="${dir === 'prev' ? 'Previous' : 'Next'} page: ${PAGES[key].label}">
      ${dir === 'prev' ? '<span class="step-arrow" aria-hidden="true">←</span>' : ''}
      <span class="step-text"><span class="step-dir">${dir === 'prev' ? 'Previous' : 'Next'}</span><span class="step-title">${PAGES[key].label}</span></span>
      ${dir === 'next' ? '<span class="step-arrow" aria-hidden="true">→</span>' : ''}
    </a>`;

  header.innerHTML = `
    <div class="header-left">
      <a class="wordmark" href="#/home" title="Home"><span class="wordmark-text">Finch</span></a>
      <h1 class="header-title"><span class="header-count">${i + 1}/${keys.length}</span>${PAGES[route].label}</h1>
    </div>
    <nav class="header-steps" aria-label="Page navigation">
      ${prev ? step(prev, 'prev') : ''}
      <button class="nav-menu-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="nav-menu">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        <span>Menu</span>
      </button>
      ${step(next, 'next')}
    </nav>
    <div class="nav-menu" id="nav-menu" role="menu" hidden>
      ${keys.map((key, n) => `
        <a role="menuitem" href="#/${key}" class="${key === route ? 'active' : ''}" ${key === route ? 'aria-current="page"' : ''}>
          <span class="nav-menu-num">${n + 1}</span>${icon(key)}<span>${PAGES[key].label}</span>
        </a>`).join('')}
    </div>
  `;

  header.querySelector('.nav-menu-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    setMenu(document.getElementById('nav-menu').hidden);
  });
  header.querySelector('.nav-menu').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
}

function setMenu(open) {
  const btn = document.querySelector('#app-header .nav-menu-btn');
  const menu = document.getElementById('nav-menu');
  if (!btn || !menu) return;
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  btn.classList.toggle('open', open);
  if (open) (menu.querySelector('a.active') || menu.querySelector('a'))?.focus();
}

document.addEventListener('click', (e) => { if (!e.target.closest('.nav-menu, .nav-menu-btn')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  const menu = document.getElementById('nav-menu');
  if (!menu || menu.hidden) return;
  if (e.key === 'Escape') {
    setMenu(false);
    document.querySelector('.nav-menu-btn')?.focus();
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const items = [...menu.querySelectorAll('a')];
    const at = items.indexOf(document.activeElement);
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  }
});

window.addEventListener('hashchange', rerender);
window.addEventListener('DOMContentLoaded', () => {
  if (!location.hash) location.hash = '#/home';
  rerender();
});
