import { renderQualification } from './qualification.js';
import { whyHtml } from './why.js';
import { salesPivot } from './salesPivot.js';
import { companyAnalyticsView, bindCompanyAnalytics } from './companyAnalytics.js';

// Pull analytics, then the law firms pivot table and correlation map, with Qualification below them.
export function renderMatrix(el, { search }) {
  el.innerHTML = `
    <h1>Activity Mapping</h1>
    ${whyHtml('matrix')}
    ${companyAnalyticsView()}
    ${salesPivot.view()}
    <section class="mx-qual" aria-label="Qualification"></section>`;
  bindCompanyAnalytics(el);
  salesPivot.bind(el);
  renderQualification(el.querySelector('.mx-qual'), { search });
}
