// Activity Mapping by Cases: all cases and cases by phase, the pivot table, case types, Pull analytics,
// then the cases spreadsheet (with its period picker, multi-select filters, metrics panel and timeline).

import { caseAnalyticsView, bindCaseAnalytics } from './case-analytics.js';
import { casePhasesView, bindCasePhases } from './case-phases.js';
import { caseTypesView } from './case-types.js';
import { pivotView, bindPivot } from './pivot.js';
import { caseSheetView, bindCaseSheet } from './case-sheet.js';

export function activityView() {
  return `
    ${casePhasesView()}
    ${pivotView()}
    ${caseTypesView()}
    ${caseAnalyticsView()}
    ${caseSheetView()}`;
}

export function bindActivity(root) {
  bindPivot(root);
  bindCaseAnalytics(root);
  bindCasePhases(root, bindCaseSheet(root));
}
