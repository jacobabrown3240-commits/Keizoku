// Tiny hash router: #/today, #/journal, #/debt, #/history, #/me (with optional ?query).
import { subscribe } from './store.js';
import { isNative, pushToWidget, pullFromWidget } from './native.js';
import * as today from './pages/today.js';
import * as journal from './pages/journal.js';
import * as debt from './pages/debt.js';
import * as history from './pages/history.js';
import * as me from './pages/me.js';

const routes = { today, journal, debt, history, me };
const view = document.getElementById('view');

function parse() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { name: routes[path] ? path : 'today', params: new URLSearchParams(query) };
}

let current = null;

function render() {
  const { name, params } = parse();
  if (current !== name) {
    view.classList.remove('enter');
    void view.offsetWidth; // restart the page-enter animation
    view.classList.add('enter');
    window.scrollTo(0, 0);
  }
  current = name;
  routes[name].render(view, params);
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.route === name));
}

window.addEventListener('hashchange', render);
subscribe(() => routes[current]?.refresh?.(view));
subscribe(pushToWidget);
// Re-render when the app comes back to the foreground (maybe on a new day), and
// pick up any check-ins made on the home-screen widget meanwhile.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  render();
  pullFromWidget();
});

render();
pullFromWidget().then(pushToWidget);

// The Android app ships its files inside the APK, so it doesn't need the offline cache.
if (!isNative && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
