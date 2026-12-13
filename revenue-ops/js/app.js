import { forecastingView, bindForecasting } from './forecasting.js';
import { customersView, bindCustomers, updateCustomers, CUSTOMERS } from './customers.js';
import { casesOf } from './customer-cases.js';
import { customerAnalyticsView, bindCustomerAnalytics } from './customer-analytics.js';
import { activityView, bindActivity } from './activity.js';
import { usersView, bindUsers } from './users.js';
import { whyHtml } from '../../js/why.js';
import { teamView, bindTeam } from './team.js';
import { casesView, bindCases } from './cases.js';
import { siteLogo, pageSwitcher, wireSwitcher } from '../../js/switcher.js';
import { COMPANIES, STATE_NAMES } from './users-data.js';
import { SAMPLE_COMPANIES } from './sample-cases-data.js';

// What the company panel shows for a customer, a sample company or an incoming firm.
// Incoming firms are real, so the panel never makes up details about them.
export function lookupCustomer(name) {
  const c = CUSTOMERS.find((x) => x.company === name);
  if (c) return { phone: c.phone, cases: () => casesOf(c) };
  const firm = COMPANIES.find((x) => x.company === name);
  if (firm) return { real: true, place: STATE_NAMES[firm.state] };
  const s = SAMPLE_COMPANIES.find((x) => x.company === name);
  return s && { place: STATE_NAMES[s.state] };
}

// The pages in the side menu, in order. Icon colour comes from --icon in css/site.css.
export const PAGES = {
  forecasting: {
    label: 'Forecasting & Client Management',
    icon: '<path d="M3 15 8 10l3 3 7-7"/><path d="M14 6h4v4"/>',
  },
  activity: {
    label: 'Activity Mapping by Cases',
    icon: '<path d="M2.5 4h17M4 4v9.5h14V4M11 13.5V16M7.5 19l3.5-3 3.5 3"/><path d="M8 10.5V9M11 10.5V7M14 10.5V8"/>',
  },
  users: {
    label: 'Incoming Users',
    icon: '<circle cx="8" cy="8" r="3"/><path d="M3 18c.5-3 2.5-5 5-5s4.5 2 5 5"/><path d="M17 7v6M14 10h6"/>',
  },
  meetings: {
    label: 'Meetings and Scheduling',
    icon: '<rect x="3" y="5" width="16" height="14" rx="2"/><path d="M3 9h16M7 3v4M15 3v4"/>',
  },
  cases: {
    label: 'Cases Overview',
    icon: '<rect x="3" y="7" width="16" height="12" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12h16"/>',
  },
  bandwidth: {
    label: 'Team Bandwidth Management',
    icon: '<path d="M3 16a8 8 0 0 1 16 0"/><path d="M11 16l4-5"/><circle cx="11" cy="16" r="1.2"/>',
  },
};

// Drawn by js/app.js, which also handles the address.
export function renderRevenue(root, page) {
  document.title = `${PAGES[page].label} · Revenue Operations`;

  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        ${siteLogo()}
        ${pageSwitcher('revenue')}
        <button class="btn menu-btn" type="button" aria-expanded="false">Menu</button>
        <nav class="nav" aria-label="Revenue Operations">
          ${Object.entries(PAGES).map(([key, p]) => `
            <a href="#revenue-${key}" class="${key === page ? 'active' : ''}" ${key === page ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p.icon}</svg>
              <span>${p.label}</span>
            </a>`).join('')}
        </nav>
      </aside>
      <main class="main">
        <div class="page-head">
          <h1>${PAGES[page].label}</h1>
        </div>
        ${whyHtml(`revenue-${page}`)}
        ${page === 'forecasting' ? forecastingView() + customerAnalyticsView() + customersView()
          : page === 'activity' ? activityView()
          : page === 'users' ? usersView()
          : page === 'cases' ? casesView()
          : page === 'bandwidth' ? teamView()
          : '<div class="empty-view">Not built yet.</div>'}
      </main>
    </div>`;

  if (page === 'forecasting') { bindForecasting(root, updateCustomers); bindCustomerAnalytics(root); bindCustomers(root); }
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
