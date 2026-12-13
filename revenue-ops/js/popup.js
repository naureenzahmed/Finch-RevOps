// The pop-up box used by the Customers table. Pass HTML; text from data must already be escaped.
export function openPopup({ title, sub, body, note }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'us-dialog';
  dlg.setAttribute('aria-labelledby', 'us-title');
  dlg.innerHTML = `
    <div class="us-head">
      <div>
        <h2 id="us-title">${title}</h2>
        <p class="sub">${sub}</p>
      </div>
      <button class="us-close" type="button" aria-label="Close">×</button>
    </div>
    <div class="us-scroll" tabindex="0">${body}</div>
    <p class="note">${note}</p>`;
  document.body.appendChild(dlg);

  const close = () => { dlg.close(); gone(); };
  const gone = () => { window.removeEventListener('hashchange', close); dlg.remove(); };
  dlg.querySelector('.us-close').addEventListener('click', close);
  // A press on the backdrop closes it.
  dlg.addEventListener('mousedown', (e) => { if (e.target === dlg) close(); });
  window.addEventListener('hashchange', close);
  dlg.addEventListener('close', gone); // the Escape key
  dlg.showModal();
}
