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
