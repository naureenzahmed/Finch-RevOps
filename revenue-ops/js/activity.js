// Activity mapping page: all cases and cases by phase, the pivot table, Pull analytics, then the cases spreadsheet (with
// its period picker, multi-select filters and metrics panel), then case types.

import { caseAnalyticsView, bindCaseAnalytics } from './case-analytics.js';
import { casePhasesView, bindCasePhases } from './case-phases.js';
import { caseTypesView } from './case-types.js';
import { pivotView, bindPivot } from './pivot.js';
import { caseSheetView, bindCaseSheet } from './case-sheet.js';

export function activityView() {
  return `
    ${casePhasesView()}
    ${pivotView()}
    ${caseAnalyticsView()}
    ${caseSheetView()}
    ${caseTypesView()}`;
}

export function bindActivity(root) {
  bindPivot(root);
  bindCaseAnalytics(root);
  bindCasePhases(root, bindCaseSheet(root));
}
