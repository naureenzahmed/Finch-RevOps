// The blue "Why this is built" section under every page's title. Edit the wording here.
// The table of contents beside it is filled in by js/toc.js.

// What each section is for. Shown on the home page, in the blue section and in each box's notes.
export const ABOUT = {
  sales: 'Sales Operations houses all the workflows and automations we use to go to market on outbound.',
  revenue: 'Revenue Operations holds all the maintenance and reporting work we do for our current clients, their account expansions, and how we can upsell our services further through new product launches, as well as supporting them in taking on more cases.',
};

const WHY = {
  // Finch RevOps
  home: [ABOUT.sales, ABOUT.revenue].join('</p><p>'),

  // Sales Operations
  queue: 'This page will allow the GTM team to see who is on their priority list today, so that they can reengage the accounts and understand the context behind the outreach. The hottest leads that need immediate engagement are at the top, based on their priority level. You can also see all the accounts that need to be reached out to today when you switch from My Book to All Accounts. At the end of the page, you’ll see the list of people that everyone is assigned to who have not been reached out to yet. The points for each company are based on engagement with our direct messages by email, our marketing material, and our landing page.',
  accounts: 'This page shows the leads at a company level rather than an individual level. This will also help us run analytics for activity mapping across the different companies that Finch is reaching out to, so that we can draw better conclusions about the sales cycle, market trends, and activity within the ICP.',
  matrix: 'This page will allow you to see a heat map of the territories that we’re going after and where there are potential leads for Finch’s growth. We can segment it with different filters to understand what type of company we should reach out to next for the highest hit rates. We can see the different correlations and qualifications that will allow us to maximize the opportunity. Then we can see what each GTM lead is accomplishing so that we can fill in any gaps in strategy and in location by state.',
  enrichment: 'This page allows everyone to have a full view of the information that we have, and quick access to mass-enrolling people into different sequences, whether it’s on email or LinkedIn. This will also allow the team to see what level of capacity their accounts are at, so that we can optimize for the largest outreach.',
  performance: `<p>This page tracks how the overall strategy is working and whether it is leading to any results in engagement through MQLs, SQLs, meetings booked, discovery meetings, security meetings, pricing meetings, contract review, negotiations, sales, and expected revenue.</p>
    <p>It also shows:</p>
    <ul>
      <li>Any correlations between the fields</li>
      <li>How the accounts we’re reaching out to are changing in terms of awareness and engagement</li>
      <li>What the GTM activity is across the team and who we are meeting</li>
      <li>Discovery meetings and what earned them, to better understand how the top of the funnel is growing</li>
    </ul>`,
  admin: `<p>This page allows for easy connections among the other software used within the company, as well as having a full-picture view of:</p>
      <ul>
        <li>Which accounts are linked to what</li>
        <li>The quality of the data</li>
        <li>How much we need to enrich, and whether our outbound issues are more of an administrative oversight</li>
      </ul>`,

  // Revenue Operations
  'revenue-forecasting': 'This page gives us a full-picture view of our revenue over a set period of time and the customers driving it. It will also allow us to pull analytics on where our revenue is coming from, and help us understand what the underlying drivers of revenue are and how we can go after more.',
  'revenue-activity': `<p>This page allows us to understand where our revenue is coming from at a case level. It also allows us to pull analytics on the activity happening across our cases, identify the correlations between different factors, and better understand what types of cases are picking up, so that we know which types of firms to go after. The correlations are auto-adjusted with every new case added to our CRM for any of our clients. This way, we have a full-picture view at all times.</p>
    <p>Then, we can see our cases by case type to make sure that we have full coverage that is comparable to the cases happening in the market.</p>
    <p>Afterwards, you can go through every single case that we have worked on to pull specific information on a case-by-case basis.</p>
    <p>Lastly, we have the metrics to understand how our operations, from intake to litigation, are running in terms of the time and resources committed.</p>`,
  'revenue-users': 'This allows Finch to get a better understanding of how many users are being onboarded onto our platform from the law firms, and what the potential account expansions are going forward to increase our revenue. This is on a user level, so that we can better understand the analytics, how we can improve our services, and where people are finding the most value.',
  'revenue-bandwidth': `<p>This page allows us to have a better idea of whether there are inefficiencies within the team. This is not a page for competition. It is truly to understand whether everyone is adequately enabled to do their best work and put their best foot forward.</p>
    <p>The total bandwidth would be adjusted to each person and their role, so that it is personalized to them. This page’s sole purpose is to flag if there is an obstacle in someone’s process that is slowing them down from doing their best work.</p>`,
};

export function whyHtml(page) {
  return `
    <section class="why" aria-labelledby="why-title">
      <div class="why-text">
        <h2 id="why-title">Why this is built:</h2>
        ${WHY[page].startsWith('<') ? WHY[page] : `<p>${WHY[page]}</p>`}
      </div>
      ${page === 'home' ? '' : '<nav class="toc" aria-labelledby="toc-title" hidden><h2 id="toc-title">Table of contents</h2><ul></ul></nav>'}
    </section>`;
}
