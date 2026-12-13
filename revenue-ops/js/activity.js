// Activity mapping page: the pivot table, Pull analytics, then the cases spreadsheet (with
// its period picker, multi-select filters and metrics panel), then case types.

import { caseAnalyticsView, bindCaseAnalytics } from './case-analytics.js';
import { caseTypesView } from './case-types.js';
import { pivotView, bindPivot } from './pivot.js';
import { caseSheetView, bindCaseSheet } from './case-sheet.js';

export function activityView() {
  return `
    ${pivotView()}
    ${caseAnalyticsView()}
    ${caseSheetView()}
    ${caseTypesView()}`;
}

export function bindActivity(root) {
  bindPivot(root);
  bindCaseAnalytics(root);
  bindCaseSheet(root);
}
