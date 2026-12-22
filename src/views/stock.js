import { field, h, openForm, openSheet, toast } from '../dom.js';
import { formatPeso, parsePeso, toInput } from '../money.js';
import { breadCode, printLabels, qrImage } from '../qr.js';
import { getState, record } from '../store.js';

export function stockView() {
  const breads = [...getState().products.values()].sort((a, b) => a.hidden - b.hidden);
  const pieces = breads.reduce((sum, p) => sum + p.stock, 0);

  return h('div.page', {},
    h('header.top', {}, h('h1', {}, 'Stock'), h('p', {}, `${pieces.toLocaleString('en-PH')} pieces in stock`)),
    h('ul.list.card', {}, breads.map((p) => h('li', {},
      h('button.row', { type: 'button', 'data-key': p.id, onclick: () => openStock(p) },
        h('span', {}, h('b', {}, p.name),
          h('small', {}, p.hidden ? 'Not for sale' : `Sells ${formatPeso(p.price)}, costs ${formatPeso(p.cost)}`)),
        h('span.amount', {}, p.stock === 0 ? 'None' : p.stock))))),
    h('div.actions', {},
      h('button.primary', { type: 'button', onclick: () => openBread() }, 'Add bread'),
      h('button', { type: 'button', onclick: () => printLabels(breads.filter((p) => !p.hidden), (p) => formatPeso(p.price)) }, 'Print QR labels')));
}

function openStock(bread) {
  const go = (next) => () => { sheet.close(); next(bread); };
  const sheet = openSheet(bread.name,
    h('p.sum', {}, 'In stock', h('strong.total', {}, bread.stock)),
    h('div.actions.stack', {},
      h('button.primary', { type: 'button', onclick: go(bake) }, 'Add baked'),
      bread.stock > 0 && h('button', { type: 'button', onclick: go(spoil) }, 'Record unsold or spoiled'),
      h('button', { type: 'button', onclick: go(showCode) }, 'Show QR code'),
      h('button', { type: 'button', onclick: go(openBread) }, 'Edit name, price or cost'),
      h('button', {
        type: 'button',
        onclick: async () => {
          const { id, name, price, cost, hidden } = bread;
          const problem = await record('product', { productId: id, name, price, cost, hidden: !hidden });
          sheet.close();
          if (problem) toast(problem);
        },
      }, bread.hidden ? 'Sell this again' : 'Stop selling this')));
}

function showCode(bread) {
  openSheet(bread.name,
    qrImage(breadCode(bread.id), `QR code for ${bread.name}`),
    h('p.hint', {}, 'Put this on the tray or bag. In Sell, tap Scan QR to add the bread.'),
    h('button.primary', { type: 'button', onclick: () => printLabels([bread], (b) => formatPeso(b.price)) }, 'Print label'));
}

function countForm(bread, type, title, action, done, extra = {}) {
  openForm({
    title, action, done,
    body: field('Pieces', { name: 'qty', inputmode: 'numeric' }),
    save: ({ qty }) => record(type, {
      productId: bread.id, qty: /^\d{1,6}$/.test(qty.trim()) ? Number(qty) : NaN, ...extra,
    }),
  });
}

const bake = (bread) =>
  countForm(bread, 'baked', `Baked ${bread.name}`, 'Add to stock', 'Added to stock.');
const spoil = (bread) =>
  countForm(bread, 'spoiled', `Unsold ${bread.name}`, 'Remove from stock', 'Removed from stock.', { cost: bread.cost });

export function openBread(bread) {
  openForm({
    title: bread ? 'Edit bread' : 'Add bread',
    action: 'Save bread',
    done: 'Bread saved.',
    body: [
      field('Name', { name: 'name', value: bread?.name }),
      field('Selling price for one piece', { name: 'price', inputmode: 'decimal', value: bread && toInput(bread.price) }),
      field('Cost to make one piece', { name: 'cost', inputmode: 'decimal', value: bread && toInput(bread.cost) }, 'Cost of the whole batch divided by the pieces it makes.'),
    ],
    save: ({ name, price, cost }) => record('product', {
      productId: bread?.id ?? crypto.randomUUID(), name: name.trim(),
      price: parsePeso(price), cost: parsePeso(cost), hidden: bread?.hidden ?? false,
    }),
  });
}
