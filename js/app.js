import { ME, ACCOUNTS, NO_CONTACT } from './data.js';
import { renderQueue } from './queue.js';
import { renderMatrix } from './matrix.js';
import { renderMyAccounts } from './myAccounts.js';
import { renderAccounts } from './accounts.js';
import { renderEnrichment } from './enrichment.js';
import { renderPerformance } from './performance.js';
import { renderAdmin } from './admin.js';
import { birdIcon, siteLogo, pageSwitcher, wireSwitcher } from './switcher.js';
import { notesHtml, bindNotes } from './notes.js';
import { whyHtml, ABOUT } from './why.js';
import { assumptionsView } from '../revenue-ops/js/assumptions.js';
import { PAGES as REVENUE_PAGES, renderRevenue, lookupCustomer } from '../revenue-ops/js/app.js';
import { setCompanyLookup } from './companyPanel.js';

// What the company panel shows for an account: its owner and the people mapped there.
const BY_NAME = new Map([...ACCOUNTS, ...NO_CONTACT].map((a) => [a.name, a]));
setCompanyLookup((name) => {
  const a = BY_NAME.get(name);
  if (!a) return lookupCustomer(name);
  return { owner: a.owner, notStarted: a.kind === 'cold' };
});

// Side menu icons. Their colour comes from --icon in css/site.css.
const ICONS = {
  queue: '<path d="M3 15 8 10l3 3 7-7"/><path d="M14 6h4v4"/>',
  myAccounts: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="13" y="3" width="6" height="6" rx="1"/><rect x="3" y="13" width="6" height="6" rx="1"/><rect x="13" y="13" width="6" height="6" rx="1"/>',
  matrix: '<path d="M4 18.5 5.2 15A7.5 7.5 0 1 1 8 17.7Z"/>',
  accounts: '<path d="M4 19V4h9v15"/><path d="M13 9h5v10"/><path d="M3 19h16"/><path d="M7 7h3M7 10.5h3M7 14h3"/>',
  enrichment: '<circle cx="8" cy="8" r="3"/><path d="M3 18c.5-3 2.5-5 5-5s4.5 2 5 5"/><circle cx="15" cy="9" r="2.3"/><path d="M14 13.5c2.3 0 4 1.7 4.5 4.5"/>',
  performance: '<path d="M3 3v16h16"/><path d="M7 15v-3M11 15V8M15 15v-5"/>',
  admin: '<circle cx="11" cy="11" r="3"/><path d="M11 2.5v2.2M11 17.3v2.2M2.5 11h2.2M17.3 11h2.2M5 5l1.6 1.6M15.4 15.4 17 17M5 17l1.6-1.6M15.4 6.6 17 5"/>',
};

// The Sales Operations views. Those without a render function show their purpose only.
const VIEWS = {
  queue: { label: 'Priority Lead List', render: renderQueue },
  myAccounts: { label: 'My Accounts', render: renderMyAccounts },
  matrix: { label: 'Team Activity Mapping', render: renderMatrix },
  accounts: { label: 'All Accounts', render: renderAccounts },
  enrichment: { label: 'Enrichment and Sequencing', render: renderEnrichment },
  performance: { label: 'Performance', render: renderPerformance },
  admin: { label: 'Admin', render: renderAdmin },
};

const state = { search: '' };

function route() {
  // Page names are plain, like #sales-queue, so links to them work on the published page too.
  // Older links looked like #/sales/queue, and before that #/gtm/queue.
  const [page, sub] = location.hash.replace(/^#\/?/, '').replace(/^gtm/, 'sales').split(/[/-]/);
  // Qualification used to be its own page; it is now part of Team Activity Mapping.
  if (page === 'sales') return { page, view: sub === 'qualification' ? 'matrix' : VIEWS[sub] ? sub : 'queue' };
  if (page === 'revenue') return { page, view: REVENUE_PAGES[sub] ? sub : 'home' };
  if (page === 'deck') return { page };
  return { page: 'home' };
}

// The boxes on the home page. Each one's notes start out as its description, until someone edits them.
// The notes keys name where notes are saved in the browser, so changing one would lose what was typed.
const HOME_CARDS = [
  { label: 'Sales Operations', href: '#sales-queue', bird: 'reading-chart', notes: 'finch-card-gtm', about: ABOUT.sales },
  { label: 'Revenue Operations', href: '#revenue', bird: 'giving-presentation', notes: 'finch-card-revenue', about: ABOUT.revenue },
  { label: 'Deck Builder', href: '#deck', bird: 'reviewing-presentation', notes: 'finch-card-deck', about: ABOUT.deck },
];

// The link stretches over the whole box in css, with the notes above it so they can be typed in.
function homeCard(c) {
  return `
        <div class="home-card">
          ${birdIcon(c.bird)}
          <div class="home-card-body">
            <a class="home-card-link" href="${c.href}">${c.label}</a>
            ${notesHtml(c.notes, 'notes-inline', c.about)}
          </div>
          <span class="arrow" aria-hidden="true">→</span>
        </div>`;
}

function render() {
  const r = route();
  const root = document.getElementById('root');
  // The two halves of the site have their own styles; only one set is on at a time.
  document.getElementById('css-sales').media = r.page === 'revenue' ? 'not all' : 'all';
  document.getElementById('css-revenue').media = r.page === 'revenue' ? 'all' : 'not all';
  if (r.page === 'revenue') { renderRevenue(root, r.view); return; }
  if (r.page === 'home') {
    document.title = 'Finch Sales and Revenue Operations Platform Prototype';
    root.innerHTML = `
      <header class="topbar">${siteLogo()}</header>
      <div class="home">
        <h1 class="home-title">Finch Sales and Revenue Operations Platform Prototype</h1>
        ${whyHtml('home')}
        ${HOME_CARDS.map(homeCard).join('')}
        ${assumptionsView({ stack: true })}
      </div>`;
    HOME_CARDS.forEach((c) => bindNotes(root, c.notes));
    return;
  }
  if (r.page === 'deck') {
    document.title = 'Deck Builder · Finch RevOps';
    root.innerHTML = `
      <header class="topbar">${siteLogo()}</header>
      <div class="home">
        ${pageSwitcher('deck')}
        <h1>Deck Builder</h1>
        ${whyHtml('deck')}
      </div>`;
    wireSwitcher(root);
    return;
  }
  renderShell(root, r.view);
}

function renderShell(root, view) {
  document.title = `${VIEWS[view].label} · Sales Operations`;
  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        ${siteLogo()}
        ${pageSwitcher('sales')}
        <button class="btn menu-btn" type="button" aria-expanded="false">Menu</button>
        <div class="search"><input type="search" placeholder="Find a person or account" aria-label="Find a person or account" value="${state.search.replace(/"/g, '&quot;')}" /></div>
        <nav class="nav" aria-label="Sales Operations">
          ${Object.entries(VIEWS).map(([key, v]) => `
            <a href="#sales-${key}" class="${key === view ? 'active' : ''}" ${key === view ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[key]}</svg>
              <span>${v.label}</span>
            </a>`).join('')}
        </nav>
        <div class="side-foot"><div>${ME}</div><div>Sample data · HubSpot not connected</div></div>
      </aside>
      <main class="main" id="view"></main>
    </div>`;

  wireSwitcher(root);
  const side = root.querySelector('.side');
  side.querySelector('.menu-btn').addEventListener('click', (e) => {
    const open = side.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });

  const main = root.querySelector('#view');
  const draw = () => {
    const v = VIEWS[view];
    if (v.render) v.render(main, { search: state.search.trim().toLowerCase(), toast });
    else main.innerHTML = `<h1>${v.label}</h1><p class="lede">${v.blurb}</p><div class="empty-view">Not built yet.</div>`;
  };
  draw();

  // Searching filters the open view, so the list you are looking at narrows as you type.
  side.querySelector('.search input').addEventListener('input', (e) => {
    state.search = e.target.value;
    draw();
  });
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
render();
