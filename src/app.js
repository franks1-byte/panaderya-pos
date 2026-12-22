import { signOut, welcome } from './account.js';
import { h } from './dom.js';
import { icon } from './icons.js';
import { getEvents, getMode, openStore } from './store.js';
import { sellView } from './views/sell.js';
import { utangView } from './views/utang.js';
import { openBread } from './views/breads.js';
import { stockView } from './views/stock.js';
import { reportsView } from './views/reports.js';

const TABS = [
  ['sell', 'Sell', sellView],
  ['utang', 'Utang', utangView],
  ['stock', 'Stock', stockView],
  ['reports', 'Reports', reportsView],
];

const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
const currentTab = () => TABS.find(([id]) => `#${id}` === location.hash) ?? TABS[0];

function firstBread() {
  return h('section.welcome', {},
    h('p.brand', {}, 'Panaderya POS'),
    h('h1', {}, 'What do you bake?'),
    h('p', {}, 'Add one bread with its selling and wholesale price. You can add the rest after.'),
    h('button.primary', { type: 'button', onclick: () => openBread() }, 'Add your first bread'),
    h('button.link', { type: 'button', onclick: signOut }, 'Sign out'));
}

const demoBar = () => h('div.demo', {},
  h('span', {}, 'Sample bakery. Nothing here is saved.'),
  h('button.small', { type: 'button', onclick: () => location.reload() }, 'Leave'));

/** Redraws the open tab from the current data. */
export function render() {
  const [active, , draw] = currentTab();
  const focused = document.activeElement?.dataset?.key; // keep the keyboard's place
  const out = getMode() === 'out';
  const empty = out || getEvents().length === 0;

  view.replaceChildren(...[
    getMode() === 'demo' && demoBar(),
    out ? welcome() : empty ? firstBread() : draw(render),
  ].filter(Boolean));
  tabs.hidden = empty;
  document.body.classList.toggle('first-run', empty);
  tabs.replaceChildren(...TABS.map(([id, label]) =>
    h('a', { href: `#${id}`, 'aria-current': id === active && 'page' }, icon(id), label)));
  if (focused) view.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus();
}

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

async function start() {
  try {
    await openStore(render);
  } catch {
    view.replaceChildren(h('section.welcome', {},
      h('h1', {}, 'No connection'),
      h('p', {}, 'Your records are online. Connect to the internet to open them.'),
      h('button.primary', { type: 'button', onclick: start }, 'Try again'),
      h('button.link', { type: 'button', onclick: signOut }, 'Sign out')));
  }
}
start();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((app) => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) app.update().catch(() => {});
    });
  }).catch(() => {}); // the app also works without it
  // Open the new version when it is ready, but never in the middle of a sale.
  const updating = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const busy = document.querySelector('dialog, .demo, .order:not(.none)');
    if (updating && !busy) location.reload();
  });
}
