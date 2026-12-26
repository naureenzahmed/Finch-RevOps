// The blue "Why this is built" section under every page's title. Edit the wording here.
// The table of contents beside it is filled in by js/toc.js.

// What each section is for. Each home page box starts with this in its notes.
export const ABOUT = {
  sales: 'Sales Operations houses all the workflows and automations we use to go to market on outbound.',
  revenue: 'Revenue Operations holds all the maintenance and reporting work we do for our current clients, their account expansions, and how we can upsell our services further through new product launches, as well as supporting them in taking on more cases.',
};

// Written to be read at a glance. goal is the one thing the page is for. Each point is what the page
// gives us, then the outcome it leads to, which is shown in bold after an arrow. Keep both to a few words.
const WHY = {
  // Finch RevOps
  home: {
    goal: 'Win new clients and grow the ones we have.',
    points: [
      ['Sales Operations: outbound workflows and automations', 'More new clients'],
      ['Revenue Operations: client reporting and account upkeep', 'More expansions, upsells, and cases'],
    ],
  },

  // Sales Operations
  queue: {
    goal: 'Reach the hottest leads first, every day.',
    points: [
      ['Leads ranked by email, marketing, and landing page engagement', 'We know who to contact first'],
      ['The context behind each account', 'More relevant outreach'],
      ['Everyone who has not been contacted yet', 'No lead is missed'],
      ['Build personalized outreach', 'Build faster trust with leads'],
    ],
  },
  pipeline: {
    goal: 'One weekly view of our deals that everyone can trust.',
    points: [
      ['Open deals and their value by stage', 'We know what revenue to expect'],
      ['What moved this week', 'We see progress as it happens'],
      ['What is at risk, and why', 'We step in before a deal is lost'],
      ['What counts as an MQL and an SQL', 'Everyone counts leads the same way'],
    ],
  },
  accounts: {
    goal: 'See the whole law firm, not just one lead.',
    points: [
      ['Leads grouped by law firm', 'A clearer view of the sales cycle'],
      ['Factors that may influence the need for a product like Finch', 'We know who needs us most'],
      ['Activity compared across law firms', 'Earlier sight of market trends'],
      ['Engagement within our ICP', 'Better targeting'],
      ['Missing contacts and details found with Clay', 'Complete buying committees'],
    ],
  },
  matrix: {
    goal: 'Know which personal injury law firms to go after next.',
    points: [
      ['Heat map of our territories', 'We find new leads faster'],
      ['Pull analytics, filters, correlations, and qualification', 'Higher hit rates'],
      ['Results by GTM lead and by state', 'We fill the gaps in our coverage'],
    ],
  },
  enrichment: {
    goal: 'Reach more people with less manual work.',
    points: [
      ['All our contact information in one place', 'Less time spent searching'],
      ['Mass enrollment by email and LinkedIn', 'More outreach, faster'],
      ['The capacity of each sending account', 'The largest outreach we can run'],
      ['Each rep’s outreach over time, one at a time', 'We see who needs support'],
    ],
  },
  performance: {
    goal: 'Know if our strategy is working.',
    points: [
      ['Every stage from MQL to expected revenue', 'We see where deals stall'],
      ['The percentage of deals that move from each stage to the next', 'We fix the biggest drop first'],
      ['A log of tests and results', 'We keep what works and stop what does not'],
      ['GTM activity and who we are meeting', 'We do more of what works'],
      ['What earned a qualified discovery meeting, and what revenue we were able to add to the forecast with the lead', 'Grow the top of funnel with what works with qualified leads'],
    ],
  },
  admin: {
    goal: 'Keep our tools connected and our data clean.',
    points: [
      ['Which accounts are linked to what', 'Every tool stays in sync'],
      ['Data quality and what needs enriching', 'Data we can trust'],
      ['Setup issues flagged', 'We fix outbound problems at the source'],
    ],
  },

  // Marketing
  'marketing-socials': {
    goal: 'Know which posts bring law firms to us.',
    points: [
      ['Interactions by platform', 'We post where law firms pay attention'],
      ['Interactions by type of post', 'We make more of what works'],
      ['The most engaged law firms', 'Sales reaches out at the right time'],
    ],
  },
  'marketing-ads': {
    goal: 'Spend on the ads that book meetings.',
    points: [
      ['Spend, clicks, and meetings for each campaign', 'We see what each meeting costs'],
      ['Campaigns side by side', 'Budget moves to the best ones'],
      ['The law firms that booked from an ad', 'We know who our ads attract'],
    ],
  },
  'marketing-landing': {
    goal: 'Turn more website visits into meetings.',
    points: [
      ['Visits to each page', 'We know what law firms look for'],
      ['Who stays over 10 seconds', 'We fix the pages people leave'],
      ['High-intent views', 'Sales reaches the most interested first'],
    ],
  },
  'marketing-events': {
    goal: 'Make every event worth the trip.',
    points: [
      ['What is coming up and who is going', 'The team arrives prepared'],
      ['The law firms we met at each event', 'Nobody is forgotten afterwards'],
      ['What each event cost', 'We return to the ones worth it'],
    ],
  },

  // Revenue Operations
  'revenue-forecasting': {
    goal: 'Know where our revenue comes from and how to get more.',
    points: [
      ['Revenue over any period', 'A full picture of our growth'],
      ['The customers behind it', 'We know which accounts have space to grow and how fast they have grown, and we flag the accounts with slow growth for further investigation'],
      ['Analytics on what drives revenue', 'We go after more of it'],
    ],
  },
  'revenue-activity': {
    goal: 'Know which case types bring in revenue, allowing us to target the right firms, cover the gaps in different states, and understand where our clients see the most value from the Finch product.',
    points: [
      ['Correlations across every case', 'We target the firms with the right types of cases'],
      ['Our case types compared to the market', 'We close gaps in our coverage'],
      ['Every case, one by one', 'We understand all the factors that allow us to bring the most value to each case'],
      ['Time and resources from intake to litigation', 'We reach scale faster, with leaner operations and better resource allocation to drive impact on our revenue'],
    ],
  },
  'revenue-users': {
    goal: 'Understand our users better, increase adoption within our clients, and improve our services for each user type.',
    points: [
      ['Users onboarded at each law firm', 'We spot account expansions and slow accounts to address the gaps'],
      ['Who uses Finch the most', 'We know who finds the most value, allowing us to better drive adoption within our client base'],
      ['Analytics for each type of user', 'Better services'],
    ],
  },
  'revenue-referrals': {
    goal: 'Know what happens to every case a law firm refers to us.',
    points: [
      ['Cases sent, accepted, and signed', 'We see where referrals are lost'],
      ['Results by referring firm and by state', 'We know which partnerships to grow'],
      ['What settled and what went to litigation', 'Referring firms know what to expect'],
    ],
  },
  'revenue-bandwidth': {
    goal: 'Help everyone do their best work, adjusted to their role and responsibilities.',
    points: [
      ['Obstacles flagged in someone’s process', 'We remove what slows them down'],
      ['Bandwidth adjusted to each person and role', 'Fair, personalized workloads'],
      ['Inefficiencies across the team', 'Everyone gets the support they need'],
    ],
  },
};

export function whyHtml(page) {
  const { goal, points } = WHY[page];
  return `
    <section class="why" aria-labelledby="why-title">
      <div class="why-text">
        <h2 id="why-title">Why this is built:</h2>
        <p class="why-goal">${goal}</p>
        <ul class="why-points">${points.map(([what, outcome]) => `<li><span>${what}</span> <b>${outcome}</b></li>`).join('')}</ul>
      </div>
      ${page === 'home' ? '' : '<nav class="toc" aria-labelledby="toc-title" hidden><h2 id="toc-title">Table of contents</h2><ul></ul></nav>'}
    </section>`;
}
