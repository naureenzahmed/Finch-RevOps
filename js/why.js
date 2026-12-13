// The blue "Why this is built" section under every page's title. Edit the wording here.

// What each section is for. Shown on the home page, in the blue section and in each box's notes.
export const ABOUT = {
  sales: 'Sales Operations houses all the workflows and automations to go to market on outbound.',
  revenue: 'Revenue Operations holds all the work for maintaining and reporting done for our current clients, their account expansions, and how we can upsell for our services further through the new product launches, as well as supporting them to intake more cases.',
};

const WHY = {
  // Finch RevOps
  home: [ABOUT.sales, ABOUT.revenue].join('</p><p>'),

  // Sales Operations
  queue: 'This will allow the GTM team to see what is on their priority list today that they need to reach out to, to reengage the accounts and understand the context behind the outreach. The hottest leads that need immediate engagement are on top from the priority level. You can also see all the accounts that need to be reached out to today when you switch from My Book to All Accounts. At the end of the page, you’ll see the list of people that everyone is assigned to and that have not been reached out to. The points for each company are determined based on engagement with a direct message by email, marketing material, and our landing page.',
  accounts: 'This page demonstrates the leads at a company level rather than an individual level. This will also help run analytics for activity mapping across the different companies that Finch is reaching out to, in order to draw better conclusions about the sales cycle, market trends, and activity within the ICP.',
  matrix: 'This page will allow you to see a heat map of the territories that we’re going after and where there are potential leads for Finch’s growth. We can segment it with different filters to understand what profile of company we should outreach to next for the highest hit rates. We can see the different correlations and qualifications that will allow us to maximize the opportunity. Then we can see what each GTM lead is accomplishing so that we can fill in any gaps in strategy and in location by state.',
  enrichment: 'This page allows everyone to have a full view of the information that we do have and quick access to mass-enrolling people into different sequences, whether it’s on email or LinkedIn. This will also allow the team to see what level of capacity their accounts are at to better optimize for the largest outreach.',
  performance: `<p>This page tracks how the overall strategy is working and if it is leading to any results in engagement through MQLs, SQLs, meetings booked, discovery meetings, security meetings, pricing meetings, contract review, negotiations, sales and expected revenue.</p>
    <p>It also shows:</p>
    <ul>
      <li>Any correlation between the fields</li>
      <li>How the accounts we’re reaching out to are changing in terms of awareness and engagement</li>
      <li>What the GTM activity is across the team, and who we are meeting</li>
      <li>Discovery meetings and what earned them, to better understand how the top of funnel is being increased</li>
    </ul>`,
  admin: `<p>This page allows for easy connections among the other software used within the company, as well as having a full-picture view of:</p>
      <ul>
        <li>What accounts are linked to what</li>
        <li>The quality of the data</li>
        <li>How much we need to enrich, and a flag if our outbound issues are more of an administrative oversight</li>
      </ul>`,

  // Revenue Operations
  'revenue-forecasting': 'This page allows a full picture view on revenue over a set period of time and the customers driving it. This page will also allow us to pull analytics on where our revenue is coming from and help us understand what the underlying drivers of revenue are and how we can go after more.',
  'revenue-activity': 'Personal injury cases can be grouped in many ways, and it is hard to see which groups matter. This pivot table shows how cases break down, which factors go together, and how each case is moving, so Finch can focus on the work its law firm clients need most.',
  'revenue-users': 'New law firms go more smoothly when the team knows them before day one. This gathers each incoming firm’s size, locations, case types and the way it runs cases, so onboarding starts prepared.',
  'revenue-meetings': 'Meetings are easy to lose between calendars, email and the CRM. This is the place for planning and tracking them next to the accounts they belong to. The page itself is still to come.',
  'revenue-cases': 'Case value drives revenue, but it is hard to see across companies. This shows every possible case by phase, value and next step, so the team knows what is coming and what needs attention.',
  'revenue-bandwidth': 'New accounts land badly when the person taking them is already full. This shows each person’s workload now and over the next six weeks, so the next account goes to someone with room.',
};

export function whyHtml(page) {
  return `
    <section class="why" aria-labelledby="why-title">
      <h2 id="why-title">Why this is built</h2>
      ${WHY[page].startsWith('<') ? WHY[page] : `<p>${WHY[page]}</p>`}
    </section>`;
}
