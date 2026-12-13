import { ACCOUNTS, STAGES } from './data.js';
import { STAGE_RANK } from './shared.js';
import { rng } from './rng.js';
import { companySample, stateName } from './companyPanel.js';
import { RECORDS as CASES, DIMENSIONS as CASE_FIELDS } from '../revenue-ops/js/cases-data.js';
import { createPivot } from '../revenue-ops/js/pivot.js';

// The pivot table on Activity Mapping in Sales Operations: one record per company.
// Stage and size are the ones on All Accounts, and state is the one in the company panel.
// SAMPLE DATA: the rest is made up, starting from a sample case of the kind the company mostly handles.

const EMPLOYEES = { '<201': [20, 200], '201-999': [201, 999], '1000-4999': [1000, 4999], '5000-9999': [5000, 9999], '10000+': [10000, 18000] };
// Warmer companies tend to have been opened more recently. Cases are listed newest first.
const RECENT = { Unaware: 1, Aware: 1.5, Engaged: 2.2, Hot: 3 };
const GROUPS = CASE_FIELDS.practiceGroup.order;
const SOURCES = CASE_FIELDS.source.order;

let cache;
function companies() {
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
      source: r() < 0.35 ? SOURCES[GROUPS.indexOf(like.practiceGroup) % SOURCES.length] : like.source,
      month: like.month,
      companies: 1,
      employees,
      revenue: Math.round(employees * (80 + r() * 120)) * 1000,
    };
  });
  return cache;
}

const { practiceGroup, caseType, department, court, source, month } = CASE_FIELDS;

export const salesPivot = createPivot({
  storeKey: 'finch-revops-sales-pivot',
  records: companies,
  dimensions: {
    practiceGroup,
    caseType,
    stage: { label: 'Stage', order: [...STAGES].sort((a, b) => STAGE_RANK[a] - STAGE_RANK[b]) },
    department,
    court,
    state: { label: 'State', order: [...new Set(companies().map((c) => c.state))].sort() },
    source,
    month,
  },
  measures: {
    companies: { label: 'Number of companies', format: 'count', aggs: ['count'], plain: true },
    employees: { label: 'Number of employees', format: 'number', aggs: ['sum', 'average', 'min', 'max'] },
    revenue: { label: 'Revenue generated', format: 'money', aggs: ['sum', 'average', 'min', 'max'] },
  },
  start: { filterFields: ['state', 'source'], rows: ['practiceGroup'], cols: ['stage'], value: { measure: 'companies', agg: 'count' } },
  noun: 'companies',
  intro: 'Slice companies by practice group, case type, stage, department, court, state, marketing source and month, the way you would in Excel',
  note: 'Sample data. Revenue generated is each company’s own revenue for a year.',
  linkedExample: 'case type and practice group',
  linked: new Set(['caseType|practiceGroup', 'practiceGroup|department', 'caseType|department', 'practiceGroup|court', 'caseType|court']),
});
