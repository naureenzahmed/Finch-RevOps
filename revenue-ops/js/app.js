import { forecastingView, bindForecasting } from './forecasting.js';
import { customersView, bindCustomers, CUSTOMERS } from './customers.js';
import { activityView, bindActivity, ADD_INDUSTRY_BUTTON } from './activity.js';
import { usersView, bindUsers } from './users.js';
import { whyHtml } from '../../js/why.js';
import { assumptionsView } from './assumptions.js';
import { teamView, bindTeam } from './team.js';
import { casesView, bindCases } from './cases.js';
import { siteLogo, pageSwitcher, wireSwitcher } from '../../js/switcher.js';
import { COMPANIES, STATE_NAMES } from './users-data.js';
import { setCompanyLookup } from '../../js/companyPanel.js';

// What the company panel shows for a customer or an incoming company.
setCompanyLookup((name) => {
  const c = CUSTOMERS.find((x) => x.company === name);
  if (c) return { phone: c.phone, people: [c.champion] };
  const n = COMPANIES.find((x) => x.company === name);
  return n && { place: STATE_NAMES[n.state], people: n.incoming.map((p) => p.name) };
});

// The pages in the side menu, in order. Icon colour comes from --icon in css/site.css.
const PAGES = {
  forecasting: {
    label: 'Forecasting & client management',
    icon: '<path d="M3 15 8 10l3 3 7-7"/><path d="M14 6h4v4"/>',
  },
  activity: {
    label: 'Activity mapping',
    icon: '<circle cx="5" cy="6" r="2"/><circle cx="17" cy="6" r="2"/><circle cx="11" cy="16" r="2"/><path d="M6.6 7.4 9.6 14.4M15.4 7.4 12.4 14.4M7 6h8"/>',
  },
  users: {
    label: 'Incoming users',
    icon: '<circle cx="8" cy="8" r="3"/><path d="M3 18c.5-3 2.5-5 5-5s4.5 2 5 5"/><path d="M17 7v6M14 10h6"/>',
  },
  meetings: {
    label: 'Meetings and scheduling',
    icon: '<rect x="3" y="5" width="16" height="14" rx="2"/><path d="M3 9h16M7 3v4M15 3v4"/>',
  },
  cases: {
    label: 'Cases overview',
    icon: '<rect x="3" y="7" width="16" height="12" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12h16"/>',
  },
  bandwidth: {
    label: 'Team bandwidth management',
    icon: '<path d="M3 16a8 8 0 0 1 16 0"/><path d="M11 16l4-5"/><circle cx="11" cy="16" r="1.2"/>',
  },
};

function route() {
  const key = location.hash.replace(/^#\/?/, '');
  return PAGES[key] ? key : 'home';
}

function render() {
  const page = route();
  const root = document.getElementById('root');
  document.title = page === 'home' ? 'Revenue Operations · Finch RevOps' : `${PAGES[page].label} · Revenue Operations`;

  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        ${siteLogo('../')}
        ${pageSwitcher('revenue', '../')}
        <button class="btn menu-btn" type="button" aria-expanded="false">Menu</button>
        <nav class="nav" aria-label="Revenue Operations">
          ${Object.entries(PAGES).map(([key, p]) => `
            <a href="#/${key}" class="${key === page ? 'active' : ''}" ${key === page ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p.icon}</svg>
              <span>${p.label}</span>
            </a>`).join('')}
        </nav>
      </aside>
      <main class="main ${page === 'home' ? 'home' : ''}">
        <div class="page-head">
          <h1>${page === 'home' ? 'Revenue Operations' : PAGES[page].label}</h1>
          ${page === 'activity' ? ADD_INDUSTRY_BUTTON : ''}
        </div>
        ${whyHtml(`revenue-${page}`)}
        ${page === 'forecasting' ? forecastingView() + customersView()
          : page === 'activity' ? activityView()
          : page === 'users' ? usersView()
          : page === 'cases' ? casesView()
          : page === 'bandwidth' ? teamView()
          : page === 'home' ? assumptionsView()
          : '<div class="empty-view">Not built yet.</div>'}
      </main>
    </div>`;

  if (page === 'forecasting') { bindForecasting(root); bindCustomers(root); }
  if (page === 'activity') bindActivity(root);
  if (page === 'users') bindUsers(root);
  if (page === 'cases') bindCases(root);
  if (page === 'bandwidth') bindTeam(root);

  wireSwitcher(root);
  const side = root.querySelector('.side');
  side.querySelector('.menu-btn').addEventListener('click', (e) => {
    const open = side.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
}

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
if (!location.hash) location.hash = '#/home';
render();
