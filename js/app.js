import { ME } from './data.js';
import { renderQueue } from './queue.js';
import { renderCells } from './cells.js';
import { renderMatrix } from './matrix.js';
import { renderMyAccounts } from './myAccounts.js';
import { renderReengagement } from './reengagement.js';
import { renderAccounts } from './accounts.js';
import { renderEnrichment } from './enrichment.js';
import { renderQualification } from './qualification.js';
import { renderPerformance } from './performance.js';
import { renderAdmin } from './admin.js';
import { birdIcon, siteLogo, pageSwitcher, wireSwitcher } from './switcher.js';
import { notesHtml, bindNotes } from './notes.js';

// Side menu icons. Their colour comes from --icon in css/site.css.
const ICONS = {
  queue: '<path d="M3 15 8 10l3 3 7-7"/><path d="M14 6h4v4"/>',
  myAccounts: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="13" y="3" width="6" height="6" rx="1"/><rect x="3" y="13" width="6" height="6" rx="1"/><rect x="13" y="13" width="6" height="6" rx="1"/>',
  matrix: '<path d="M4 18.5 5.2 15A7.5 7.5 0 1 1 8 17.7Z"/>',
  reengagement: '<path d="M4 11a7 7 0 1 0 2.2-5.1"/><path d="M4 3.5V7h3.5"/>',
  accounts: '<path d="M4 19V4h9v15"/><path d="M13 9h5v10"/><path d="M3 19h16"/><path d="M7 7h3M7 10.5h3M7 14h3"/>',
  cells: '<rect x="3" y="3" width="16" height="16" rx="1"/><path d="M3 8.5h16M3 13.5h16M8.5 3v16M13.5 3v16"/>',
  enrichment: '<circle cx="8" cy="8" r="3"/><path d="M3 18c.5-3 2.5-5 5-5s4.5 2 5 5"/><circle cx="15" cy="9" r="2.3"/><path d="M14 13.5c2.3 0 4 1.7 4.5 4.5"/>',
  qualification: '<rect x="3" y="4" width="15" height="15" rx="2"/><path d="m7 11 3 3 9-9"/>',
  performance: '<path d="M3 3v16h16"/><path d="M7 15v-3M11 15V8M15 15v-5"/>',
  admin: '<circle cx="11" cy="11" r="3"/><path d="M11 2.5v2.2M11 17.3v2.2M2.5 11h2.2M17.3 11h2.2M5 5l1.6 1.6M15.4 15.4 17 17M5 17l1.6-1.6M15.4 6.6 17 5"/>',
};

// The GTM Intelligence views. Those without a render function show their purpose only.
const VIEWS = {
  queue: { label: 'Queue', render: renderQueue },
  myAccounts: { label: 'My accounts', render: renderMyAccounts },
  matrix: { label: 'Matrix', render: renderMatrix },
  reengagement: { label: 'Re-engagement', render: renderReengagement },
  accounts: { label: 'Accounts', render: renderAccounts },
  cells: { label: 'Cells', render: renderCells },
  enrichment: { label: 'Enrichment', render: renderEnrichment },
  qualification: { label: 'Qualification', render: renderQualification },
  performance: { label: 'Performance', render: renderPerformance },
  admin: { label: 'Admin', render: renderAdmin },
};

const state = { search: '' };

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  if (parts[0] === 'gtm') return { page: 'gtm', view: VIEWS[parts[1]] ? parts[1] : 'queue' };
  if (parts[0] === 'deck') return { page: 'deck' };
  return { page: 'home' };
}

// The boxes on the home page, each with its own notes under the title.
const HOME_CARDS = [
  { label: 'GTM Intelligence', href: '#/gtm/queue', bird: 'reading-chart', notes: 'finch-card-gtm' },
  { label: 'Deck Builder', href: '#/deck', bird: 'reviewing-presentation', notes: 'finch-card-deck' },
  { label: 'Revenue Operations', href: 'revenue-ops/#/home', bird: 'giving-presentation', notes: 'finch-card-revenue' },
];

// The link stretches over the whole box in css, with the notes above it so they can be typed in.
function homeCard(c) {
  return `
        <div class="home-card">
          ${birdIcon(c.bird)}
          <div class="home-card-body">
            <a class="home-card-link" href="${c.href}">${c.label}</a>
            ${notesHtml(c.notes, 'notes-inline')}
          </div>
          <span class="arrow" aria-hidden="true">→</span>
        </div>`;
}

function render() {
  const r = route();
  const root = document.getElementById('root');
  if (r.page === 'home') {
    document.title = 'Finch RevOps';
    root.innerHTML = `
      <header class="topbar">${siteLogo()}</header>
      <div class="home">
        <h1>Finch RevOps</h1>
        ${HOME_CARDS.map(homeCard).join('')}
        ${notesHtml('finch-home')}
      </div>`;
    HOME_CARDS.forEach((c) => bindNotes(root, c.notes));
    bindNotes(root, 'finch-home');
    return;
  }
  if (r.page === 'deck') {
    document.title = 'Deck Builder · Finch RevOps';
    root.innerHTML = `
      <header class="topbar">${siteLogo()}</header>
      <div class="home">
        ${pageSwitcher('deck')}
        <h1>Deck Builder</h1>
        ${notesHtml('finch-deck')}
      </div>`;
    wireSwitcher(root);
    bindNotes(root, 'finch-deck');
    return;
  }
  renderShell(root, r.view);
}

function renderShell(root, view) {
  document.title = `${VIEWS[view].label} · GTM Intelligence`;
  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        ${siteLogo()}
        ${pageSwitcher('gtm')}
        <button class="btn menu-btn" type="button" aria-expanded="false">Menu</button>
        <div class="search"><input type="search" placeholder="Find a person or account" aria-label="Find a person or account" value="${state.search.replace(/"/g, '&quot;')}" /></div>
        <nav class="nav" aria-label="GTM Intelligence">
          ${Object.entries(VIEWS).map(([key, v]) => `
            <a href="#/gtm/${key}" class="${key === view ? 'active' : ''}" ${key === view ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[key]}</svg>
              <span>${v.label}</span>
            </a>`).join('')}
        </nav>
        <div class="side-foot"><div>${ME}</div><div>Sample data · HubSpot not connected</div></div>
      </aside>
      <div class="view-col">
        <main class="main" id="view"></main>
        ${notesHtml(`finch-gtm-${view}`)}
      </div>
    </div>`;

  wireSwitcher(root);
  bindNotes(root, `finch-gtm-${view}`);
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
if (!location.hash) location.hash = '#/home';
render();
