// The browser decides when installation is available. Never cache ERP responses.
const bar = document.querySelector('.erp-mobile');
const install = bar.querySelector('button');
const status = bar.querySelector('[role=status]');
const standalone = matchMedia('(display-mode: standalone)');
let pending;
let installed = standalone.matches;
let failed = false;

function render() {
  const offline = !navigator.onLine;
  install.hidden = offline || installed || !pending;
  status.textContent = offline
    ? 'Hors connexion. Vérifiez vos opérations avant de réessayer après reconnexion.'
    : failed ? 'Installation indisponible. Réessayez depuis le menu du navigateur.' : '';
  bar.hidden = install.hidden && !status.textContent;
}

window.addEventListener('beforeinstallprompt', event => {
  if (installed || standalone.matches) return;
  event.preventDefault();
  pending = event;
  failed = false;
  render();
});
install.addEventListener('click', async () => {
  if (!pending || installed || !navigator.onLine) return;
  const request = pending;
  pending = null;
  render();
  try {
    await request.prompt();
  } catch {
    failed = !installed && !pending;
    render();
  }
});
window.addEventListener('appinstalled', () => {
  installed = true;
  pending = null;
  failed = false;
  render();
});
for (const event of ['online', 'offline', 'pageshow']) window.addEventListener(event, render);
render();

// Reuse the authorized menu and its existing toggle. Rotation must not reset forms.
const shade = document.querySelector('.erp-menu-shade');
if (shade?.addEventListener) {
  const phone = matchMedia('(max-width:760px)');
  function closeDrawer(restoreFocus) {
    const toggle = document.querySelector('#erp.erp-mobile-open>.erp-mobile-nav button[aria-expanded=true]');
    if (!toggle) return;
    toggle.click();
    if (restoreFocus) toggle.focus({preventScroll:true});
  }
  shade.addEventListener('click', () => closeDrawer(true));
  window.addEventListener('keydown', event => {
    if (phone.matches && event.key === 'Escape' && !event.defaultPrevented) closeDrawer(true);
  });
  phone.addEventListener?.('change', () => closeDrawer(false));
}
