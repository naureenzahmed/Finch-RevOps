import { ME, ACCOUNTS, NO_CONTACT } from './data.js';
import { renderQueue } from './queue.js';
import { renderPipeline } from './pipeline.js';
import { renderMatrix } from './matrix.js';
import { renderAccounts } from './accounts.js';
import { renderEnrichment } from './enrichment.js';
import { renderPerformance } from './performance.js';
import { renderAdmin } from './admin.js';
import { renderSocials, renderAds, renderLanding, renderEvents } from './marketing.js';
import { birdIcon, siteLogo, sideMenu, wireMenu } from './sideMenu.js';
import { notesHtml, bindNotes } from './notes.js';
import { whyHtml, ABOUT } from './why.js';
import { bindToc, bindToTop, openSection } from './toc.js';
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

// The Sales Operations pages, in menu order. Icon colour comes from --icon in css/site.css.
const VIEWS = {
  queue: {
    label: 'Priority Lead List', render: renderQueue,
    icon: '<path d="M3 15 8 10l3 3 7-7"/><path d="M14 6h4v4"/>',
  },
  pipeline: {
    label: 'Weekly Pipeline', render: renderPipeline,
    icon: '<path d="M3 4h16l-6 7.5V18l-4-2v-4.5Z"/>',
  },
  accounts: {
    label: 'Accounts', render: renderAccounts,
    icon: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="13" y="3" width="6" height="6" rx="1"/><rect x="3" y="13" width="6" height="6" rx="1"/><rect x="13" y="13" width="6" height="6" rx="1"/>',
  },
  matrix: {
    label: 'Activity Mapping', render: renderMatrix,
    icon: '<path d="M4 18.5 5.2 15A7.5 7.5 0 1 1 8 17.7Z"/>',
  },
  enrichment: {
    label: 'Enrichment and Sequencing', render: renderEnrichment,
    icon: '<circle cx="8" cy="8" r="3"/><path d="M3 18c.5-3 2.5-5 5-5s4.5 2 5 5"/><circle cx="15" cy="9" r="2.3"/><path d="M14 13.5c2.3 0 4 1.7 4.5 4.5"/>',
  },
  performance: {
    label: 'Performance', render: renderPerformance,
    icon: '<path d="M3 3v16h16"/><path d="M7 15v-3M11 15V8M15 15v-5"/>',
  },
  admin: {
    label: 'Admin', render: renderAdmin,
    icon: '<circle cx="11" cy="11" r="3"/><path d="M11 2.5v2.2M11 17.3v2.2M2.5 11h2.2M17.3 11h2.2M5 5l1.6 1.6M15.4 15.4 17 17M5 17l1.6-1.6M15.4 6.6 17 5"/>',
  },
};

const MARKETING = {
  socials: {
    label: 'Socials Engagement', render: renderSocials,
    icon: '<path d="M4 4h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 15h-7l-4.5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 4Z"/><path d="M7 9.5h8"/>',
  },
  ads: {
    label: 'Ad Campaigns', render: renderAds,
    icon: '<path d="M3 8.5v5h3.5L16 18V4L6.5 8.5Z"/><path d="M7 13.5 8.5 19M19 9v4"/>',
  },
  landing: {
    label: 'Landing Page Interactions', render: renderLanding,
    icon: '<path d="M19 9V5.5A1.5 1.5 0 0 0 17.500 4h-13A1.5 1.500 0 0 0 3 5.500v10A1.500 1.500 0 0 0 4.500 17H9M3 8h16"/><path d="m12 11.500 7 2.700-3 1.300-1.300 3Z"/>',
  },
  events: {
    label: 'Conferences & External Events', render: renderEvents,
    icon: '<rect x="3" y="4.5" width="16" height="14.5" rx="2"/><path d="M3 9h16M7.5 2.5v4M14.5 2.5v4"/>',
  },
};
// In the menu but not built yet: give one a render function, like those above, to fill it in.
const FEEDBACK = {
  request: { label: 'Request Feature', icon: '<circle cx="11" cy="11" r="8"/><path d="M11 7.5v7M7.5 11h7"/>' },
  defect: { label: 'Report Defect', icon: '<path d="M11 3 20 18.5H2Z"/><path d="M11 9v4.5M11 16v.1"/>' },
};

// The side menu, in order.
const SECTIONS = [
  { key: 'sales', label: 'Sales Operations', pages: VIEWS },
  { key: 'revenue', label: 'Revenue Operations', pages: REVENUE_PAGES },
  { key: 'marketing', label: 'Marketing', pages: MARKETING },
  { key: 'feedback', label: 'Product Feedback', pages: FEEDBACK },
];

const state = { search: '' };

function route() {
  // Page names are plain, like #sales-queue, so links to them work on the published page too.
  // Older links looked like #/sales/queue, and before that #/gtm/queue.
  const [page, sub] = location.hash.replace(/^#\/?/, '').replace(/^gtm/, 'sales').split(/[/-]/);
  // Revenue Operations opens on its first page, Forecasting & Client Management.
  // Two pages moved: Qualification is now part of Activity Mapping, and My Accounts part of Accounts.
  const moved = { qualification: 'matrix', myAccounts: 'accounts' };
  if (page === 'sales') return { page, view: moved[sub] || (VIEWS[sub] ? sub : 'queue') };
  // Cases Overview is now part of Activity Mapping by Cases.
  if (page === 'revenue') return { page, view: sub === 'cases' ? 'activity' : REVENUE_PAGES[sub] ? sub : 'forecasting' };
  const other = { marketing: MARKETING, feedback: FEEDBACK }[page];
  if (other) return { page, view: other[sub] ? sub : Object.keys(other)[0] };
  return { page: 'home' };
}

// The boxes on the home page. Each one's notes start out as its description, until someone edits them.
// The notes keys name where notes are saved in the browser, so changing one would lose what was typed.
const HOME_CARDS = [
  { label: 'Sales Operations', href: '#sales-queue', bird: 'reading-chart', notes: 'finch-card-gtm', about: ABOUT.sales },
  { label: 'Revenue Operations', href: '#revenue', bird: 'giving-presentation', notes: 'finch-card-revenue', about: ABOUT.revenue },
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
  if (r.page === 'revenue') { renderRevenue(root, r.view, sideMenu(SECTIONS, r.page, r.view)); return; }
  renderShell(root, r.page, r.view);
}

// Drawn beside the side menu, like every other page. .home in css/site.css makes it bigger than the rest.
function renderHome(main) {
  main.classList.add('home');
  main.innerHTML = `
        <div class="home-head">
          ${birdIcon('reviewing-presentation')}
          <h1 class="home-title">Finch Sales and Revenue Operations Platform Prototype</h1>
        </div>
        ${whyHtml('home')}
        ${HOME_CARDS.map(homeCard).join('')}
        ${assumptionsView()}`;
  HOME_CARDS.forEach((c) => bindNotes(main, c.notes));
}

function renderShell(root, page, view) {
  const section = SECTIONS.find((x) => x.key === page);
  const v = section ? section.pages[view] : { render: renderHome };
  document.title = section ? `${v.label} · ${section.label}` : 'Finch Sales and Revenue Operations Platform Prototype';
  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        ${siteLogo()}
        <button class="btn menu-btn" type="button" aria-expanded="false">Menu</button>
        ${page === 'sales' ? `<div class="search"><input type="search" placeholder="Find a person or account" aria-label="Find a person or account" value="${state.search.replace(/"/g, '&quot;')}" /></div>` : ''}
        ${sideMenu(SECTIONS, page, view)}
        <div class="side-foot"><div>${ME}</div><div>Sample data · HubSpot not connected</div></div>
      </aside>
      <main class="main" id="view"></main>
    </div>`;

  wireMenu(root);

  const main = root.querySelector('#view');
  const draw = () => {
    if (v.render) v.render(main, { search: state.search.trim().toLowerCase(), toast });
    else main.innerHTML = `<h1>${v.label}</h1><div class="empty-view">Not built yet.</div>`;
  };
  draw();

  // Searching filters the open view, so the list you are looking at narrows as you type.
  root.querySelector('.search input')?.addEventListener('input', (e) => {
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

window.addEventListener('hashchange', () => { render(); if (!openSection()) window.scrollTo(0, 0); });
bindToc(document.getElementById('root'));
bindToTop();
render();
openSection();
