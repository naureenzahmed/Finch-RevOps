import { ACCOUNTS, STAGES } from './data.js';
import { STAGE_RANK } from './shared.js';
import { rng } from './rng.js';
import { companySample, stateName } from './companyPanel.js';
import { RECORDS as CASES, DIMENSIONS as CASE_FIELDS } from '../revenue-ops/js/cases-data.js';
import { createPivot } from '../revenue-ops/js/pivot.js';

// The pivot table on Activity Mapping in Sales Operations: one record per company.
// Stage and size are the ones on Accounts, and state is the one in the company panel.
// SAMPLE DATA: the rest is made up, starting from a sample case of the kind the company mostly handles.

const EMPLOYEES = { '1–10': [2, 10], '11–50': [11, 50], '51–200': [51, 200], '201+': [201, 600] };
// Warmer companies tend to have been opened more recently. Cases are listed newest first.
const RECENT = { Unaware: 1, Aware: 1.5, Engaged: 2.2, Hot: 3 };
const GROUPS = CASE_FIELDS.practiceGroup.order;
const SOURCES = CASE_FIELDS.source.order;
// How we reach out ourselves, on top of the marketing sources.
const OUTBOUND = ['Email outbound', 'Cold call', 'LinkedIn message'];

export const LEAD_SOURCES = [...SOURCES, ...OUTBOUND];

// About half of the companies came from our own outreach: mostly email, then LinkedIn, then calls.
function outbound(name) {
  const x = rng(`lead-source-${name}`)();
  return x < 0.22 ? OUTBOUND[0] : x < 0.33 ? OUTBOUND[1] : x < 0.5 ? OUTBOUND[2] : null;
}

// In the same order as ACCOUNTS.
let cache;
export function companies() {
  cache ||= ACCOUNTS.map((a) => {
    const r = rng(`pivot-${a.name}`);
    const state = stateName(companySample(a.name).about.place);
    let like;
    // Only no-fault states have PIP / no-fault work.
    do like = CASES[Math.floor(r() ** RECENT[a.stage] * CASES.length)];
    while (like.practiceGroup === 'PIP / no-fault' && !['Florida', 'New York'].includes(state));
    const [low, high] = EMPLOYEES[a.size];
    const employees = Math.round(low + r() * (high - low));
    return {
      practiceGroup: like.practiceGroup,
      caseType: like.caseType,
      stage: a.stage,
      department: like.department,
      court: like.court,
      state,
      // Each practice group has a source that brings in more of its work.
      source: outbound(a.name) || (r() < 0.35 ? SOURCES[GROUPS.indexOf(like.practiceGroup) % SOURCES.length] : like.source),
      month: like.month,
      companies: 1,
      employees,
      revenue: Math.round(employees * (150 + r() * 200)) * 1000,
    };
  });
  return cache;
}

const { practiceGroup, caseType, department, court, month } = CASE_FIELDS;

// The fields, listed under the same kind of headings as the pivot table in Revenue Operations.
const KIND = 'Kind of case';
const PROGRESS = 'Progress';
const WHERE = 'Who and where';

export const salesPivot = createPivot({
  storeKey: 'finch-revops-sales-pivot',
  records: companies,
  dimensions: {
    practiceGroup: { ...practiceGroup, section: KIND },
    caseType: { ...caseType, section: KIND, within: true }, // each case type belongs to one practice group
    stage: { section: PROGRESS, label: 'Stage', order: [...STAGES].sort((a, b) => STAGE_RANK[a] - STAGE_RANK[b]) },
    source: { section: PROGRESS, label: 'Lead source', order: LEAD_SOURCES },
    month: { ...month, section: PROGRESS, label: 'Month of buying signal' },
    state: { section: WHERE, label: 'State', order: [...new Set(companies().map((c) => c.state))].sort() },
    court: { ...court, section: WHERE },
    department: { ...department, section: WHERE },
  },
  measures: {
    companies: { section: 'Companies', label: 'Number of companies', format: 'count', aggs: ['count'], plain: true },
    employees: { section: 'Companies', label: 'Number of employees', format: 'number', aggs: ['sum', 'average', 'min', 'max'] },
    revenue: { section: 'Money', label: 'Estimated revenue', format: 'money', aggs: ['sum', 'average', 'min', 'max'] },
  },
  start: { filterFields: ['state', 'source'], rows: ['practiceGroup'], cols: ['stage'], value: { measure: 'companies', agg: 'count' } },
  title: 'Analysis Table',
  fieldsTitle: 'Analysis Table fields',
  totalsChoice: false,
  noun: 'companies',
  intro: 'Slice companies by the kind of case they handle, how far along they are, and who and where they are',
  note: 'Sample data. Estimated revenue is each company’s own revenue for one year.',
  linkedExample: 'case type and practice group',
  linked: new Set(['caseType|practiceGroup', 'practiceGroup|department', 'caseType|department', 'practiceGroup|court', 'caseType|court']),
});
