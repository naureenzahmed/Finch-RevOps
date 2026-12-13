// The blue "Why this is built" section under every page's title. Edit the wording here.

// What each section is for. Shown on the home page, in the blue section and in each box's notes.
export const ABOUT = {
  sales: 'Sales Operations houses all the workflows and automations to go to market on outbound.',
  revenue: 'Revenue Operations holds all the work for maintaining and reporting done for our current clients, their account expansions, and how we can upsell for our services further through the new product launches, as well as supporting them to intake more cases.',
  deck: 'For Deck Builder, this allows building all the external-facing material in the form of slide decks, one-pagers, and others.',
};

const WHY = {
  // Finch RevOps
  home: [ABOUT.sales, ABOUT.revenue, ABOUT.deck].join('</p><p>'),
  deck: 'Decks get rebuilt from scratch for every meeting. This is the place for building them alongside the account and revenue information they draw on. The builder itself is still to come.',

  // Sales Operations
  queue: 'This will allow the GTM team to see what is on their priority list today that they need to reach out to, to reengage the accounts and understand the context behind the outreach. The hottest leads that need immediate engagement are on top from the priority level. You can also see all the accounts that need to be reached out to today when you switch from My Book to All Accounts. At the end of the page, you’ll see the list of people that everyone is assigned to and that have not been reached out to. The points for each company are determined based on engagement with a direct message by email, marketing material, and our landing page.',
  myAccounts: 'This page demonstrates the leads at a company level rather than an individual level. This will also help run analytics for activity mapping across the different companies that Finch is reaching out to, in order to draw better conclusions about the sales cycle, market trends, and activity within the ICP.',
  matrix: 'This page will allow you to see a heat map of where there are potential leads for Finch’s growth. We can segment it with different filters to understand what profile of company we should outreach to next for the highest hit rates. We can see the different correlations and qualifications that will allow us to maximize the opportunity. Then we can see what each GTM lead is accomplishing so that we can fill in any gaps in strategy and in location by state.',
  accounts: 'Everyone needs to work from the same target list. This is the full list in one view, with stage, committee coverage, owner and history, so any set of accounts can be filtered and exported.',
  enrichment: 'Outreach stalls when the right contact is missing or nobody can see what has gone out. This finds the cheapest gaps to fill first, then shows who is sending sequences and what goes out next.',
  performance: 'Activity alone does not show whether it is working. This tracks how accounts are moving, sector by sector and rep by rep, and what is earning meetings, so the team can do more of what works.',
  admin: 'Every other page is only as good as the data behind it. This shows reported bugs, sync health and data quality in one place, so problems are caught before they mislead anyone.',

  // Revenue Operations
  'revenue-home': 'A forecast is only useful if people trust what is behind it. This sets out the pricing and fee assumptions up front, so everyone reads the revenue numbers the same way.',
  'revenue-forecasting': 'Revenue and customer health are often tracked apart. This puts actuals against forecast next to each customer’s usage, revenue and champion, so a gap can be traced to the account behind it.',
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
      <p>${WHY[page]}</p>
    </section>`;
}
