// Activity Mapping by Cases: all cases, metrics, timeline metrics, cases by phase, case types, Pull
// analytics, the Case Analysis Table, then the cases spreadsheet. The metrics, timeline and spreadsheet
// share one period and one set of filters (see case-sheet.js).

import { caseAnalyticsView, bindCaseAnalytics } from './case-analytics.js';
import { allCasesView, casePhasesView, bindCasePhases } from './case-phases.js';
import { caseTypesView } from './case-types.js';
import { pivotView, bindPivot } from './pivot.js';
import { metricsView, timelineView, caseSheetView, bindCaseSheet } from './case-sheet.js';

export function activityView() {
  return `
    ${allCasesView()}
    ${metricsView()}
    ${timelineView()}
    ${casePhasesView()}
    ${caseTypesView()}
    ${caseAnalyticsView()}
    ${pivotView()}
    ${caseSheetView()}`;
}

export function bindActivity(root) {
  bindPivot(root);
  bindCaseAnalytics(root);
  bindCasePhases(root, bindCaseSheet(root));
}
