import { breadArt, icon } from './art.js';
import { h, toast } from './dom.js';
import { getEvents, openStore, replaceAll } from './store.js';
import { sampleEvents } from './sample.js';
import { sellView } from './views/sell.js';
import { utangView } from './views/utang.js';
import { openBread, stockView } from './views/stock.js';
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

function welcome() {
  return h('section.welcome', {},
    h('div.shelf', {}, ['Pandesal', 'Ensaymada', 'Buttercup', 'Kababayan', 'Spanish', 'Cheese'].map(breadArt)),
    h('h1', {}, 'Panaderya'),
    h('p', {}, 'Record sales, GCash and utang for your bakery. It works without internet, and everything stays on this device.'),
    h('button.primary', { type: 'button', onclick: () => openBread() }, 'Add your first bread'),
    h('button', {
      type: 'button',
      onclick: async () => {
        await replaceAll(sampleEvents());
        toast('Sample bakery loaded. Clear it any time in Reports.');
      },
    }, 'Try a sample bakery'));
}

/** Redraws the open tab from the current data. */
export function render() {
  const [active, , draw] = currentTab();
  const focused = document.activeElement?.dataset?.key; // keep the keyboard's place
  const empty = getEvents().length === 0;

  view.replaceChildren(empty ? welcome() : draw(render));
  tabs.hidden = empty;
  document.body.classList.toggle('closed', empty);
  tabs.replaceChildren(...TABS.map(([id, label]) =>
    h('a', { href: `#${id}`, 'aria-current': id === active && 'page' }, icon(id), label)));
  if (focused) view.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus();
}

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

try {
  await openStore(render);
} catch {
  view.replaceChildren(h('section.welcome', {},
    h('h1', {}, 'Panaderya'),
    h('p', {}, 'This browser is blocking storage, so sales cannot be saved. Leave private browsing and open the app again.')));
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
