// The bird drawings beside each page's name. "plain" is the one from the Finch logo.
export const birdIcon = (name) => `<img class="bird" src="img/bird-${name}.png" alt="" />`;

// The Finch logo for the top left corner of every page. It always leads to the home page.
export function siteLogo() {
  return `<a class="site-logo" href="#home"><img src="img/finch-logo.jpg" width="399" height="86" alt="Finch home" /></a>`;
}

const HOME = { label: 'Home', icon: '<path d="M3 10.5 11 3.5l8 7"/><path d="M5 9v9.5h12V9M9 18.5V13h4v5.5"/>' };

// The side menu, the same on every page: Home, then each section's name with its pages under it.
// sections: [{ key, label, pages: { name: { label, icon } } }]. A page's address is #key-name.
export function sideMenu(sections, page, view) {
  const link = (href, on, p) => `
            <a href="${href}" class="${on ? 'active' : ''}" ${on ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p.icon}</svg>
              <span>${p.label}</span>
            </a>`;
  return `
        <nav class="nav" aria-label="Pages">
          <div class="nav-group">${link('#home', page === 'home', HOME)}</div>
          ${sections.map((s) => `
          <div class="nav-group" role="group" aria-labelledby="nav-${s.key}">
            <div class="nav-title" id="nav-${s.key}">${s.label}</div>
            ${Object.entries(s.pages).map(([name, p]) => link(`#${s.key}-${name}`, s.key === page && name === view, p)).join('')}
          </div>`).join('')}
        </nav>`;
}

// The Menu button that opens the side menu on small screens.
export function wireMenu(root) {
  const side = root.querySelector('.side');
  side.querySelector('.menu-btn').addEventListener('click', (e) => {
    const open = side.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
}
