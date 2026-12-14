// The team. Change names here, and they change everywhere: the sequences on Enrichment and Sequencing
// in Sales Operations, and the case team leads on Activity Mapping in Revenue Operations.
// Team Bandwidth Management has its own list, with roles, in revenue-ops/js/team.js.
// email and linkedin set how busy the sample data makes each person; on is whether their weekly run
// starts out on, until someone switches it on the page.
// The case team leads are everyone who isn't one of the GTM_LEADS below.
export const TEAM = [
  { name: 'Remy Gordon', email: 5, linkedin: 16 },
  { name: 'Kelly Jacques', email: 3, linkedin: 9, on: true },
  { name: 'Meg Richards', email: 7, linkedin: 12 },
  { name: 'Kyle Winter', email: 2, linkedin: 14 },
  { name: 'Kelsey (Cunniff) Fazio', email: 4, linkedin: 7 },
  { name: 'Mo Abdulla', email: 6, linkedin: 11, on: true },
  { name: 'Chris Williams', email: 2, linkedin: 5 },
  { name: 'Ellie Bowmer', email: 4, linkedin: 0, noLinkedin: true },
  { name: 'Cole Rider', email: 3, linkedin: 8 },
  { name: 'Jimena Abejon Fuertes', email: 5, linkedin: 10 },
  { name: 'Scott Elliott', email: 3, linkedin: 13 },
  { name: 'Chandler Kay', email: 4, linkedin: 6 },
  { name: 'Dougall Hamilton', email: 4, linkedin: 11 },
  { name: 'Rachel Fuld Cohen', email: 6, linkedin: 9 },
  { name: 'Cam Krystkowiak', email: 3, linkedin: 12 },
  { name: 'Beeta Rezakhani', email: 5, linkedin: 9 },
];

// The GTM leads, who share out the accounts and deals on every Sales Operations page.
// Each name must be spelled the same as in the list above.
export const GTM_LEADS = ['Kelly Jacques', 'Meg Richards', 'Dougall Hamilton', 'Kyle Winter', 'Cam Krystkowiak', 'Ellie Bowmer', 'Beeta Rezakhani'];
