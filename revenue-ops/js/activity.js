// Activity mapping page: the pivot table, then the cases spreadsheet (with
// its period picker, multi-select filters and metrics panel), then case types.

import { caseTypesView } from './case-types.js';
import { pivotView, bindPivot } from './pivot.js';
import { caseSheetView, bindCaseSheet } from './case-sheet.js';

export function activityView() {
  return `
    ${pivotView()}
    ${caseSheetView()}
    ${caseTypesView()}`;
}

export function bindActivity(root) {
  bindPivot(root);
  bindCaseSheet(root);
}
