import { renderQualification } from './qualification.js';
import { whyHtml } from './why.js';
import { pivotView, bindPivot } from '../revenue-ops/js/pivot.js';

// The same pivot table and correlation map as Activity Mapping in Revenue Operations,
// with Qualification below them.
export function renderMatrix(el, { search }) {
  el.innerHTML = `
    <h1>Activity Mapping</h1>
    ${whyHtml('matrix')}
    ${pivotView()}
    <section class="mx-qual" aria-label="Qualification"></section>`;
  bindPivot(el);
  renderQualification(el.querySelector('.mx-qual'), { search });
}
