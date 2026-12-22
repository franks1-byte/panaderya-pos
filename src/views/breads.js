// Adding breads and changing their prices and pieces.
import { field, h, openForm, openSheet, toast } from '../dom.js';
import { formatPeso, parsePeso, toInput } from '../money.js';
import { getState, record } from '../store.js';

export function openBreads() {
  const breads = [...getState().products.values()].sort((a, b) => a.hidden - b.hidden);
  const sheet = openSheet('Edit breads', h('ul.list', {}, breads.map((p) => h('li', {},
    h('button.row', { type: 'button', onclick: () => { sheet.close(); openPieces(p); } },
      h('span', {}, h('b', {}, p.name),
        h('small', {}, p.hidden ? 'Not for sale' : `Sells ${formatPeso(p.price)}, wholesale ${formatPeso(p.cost)}`)),
      h('span.amount', {}, p.stock === 0 ? 'None' : `${p.stock} pcs`))))));
}

export function openPieces(bread) {
  const go = (next) => () => { sheet.close(); next(bread); };
  const sheet = openSheet(bread.name,
    h('p.sum', {}, 'Ready to sell', h('strong.total', {}, bread.stock)),
    h('div.actions.stack', {},
      h('button.primary', { type: 'button', onclick: go(bake) }, 'Add baked'),
      bread.stock > 0 && h('button', { type: 'button', onclick: go(spoil) }, 'Record unsold or spoiled'),
      h('button', { type: 'button', onclick: go(openBread) }, 'Edit name or prices'),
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
  countForm(bread, 'baked', `Baked ${bread.name}`, 'Add pieces', 'Pieces added.');
const spoil = (bread) =>
  countForm(bread, 'spoiled', `Unsold ${bread.name}`, 'Remove pieces', 'Pieces removed.', { cost: bread.cost });

export function openBread(bread) {
  openForm({
    title: bread ? 'Edit bread' : 'Add bread',
    action: 'Save bread',
    done: 'Bread saved.',
    body: [
      field('Name', { name: 'name', value: bread?.name }),
      field('Selling price for one piece', { name: 'price', inputmode: 'decimal', value: bread && toInput(bread.price) }),
      field('Wholesale price for one piece', { name: 'cost', inputmode: 'decimal', value: bread && toInput(bread.cost) }, 'Your profit is the selling price minus this.'),
      !bread && field('Pieces ready to sell now', { name: 'opening', inputmode: 'numeric' }, 'Leave blank if none are baked yet.'),
    ].filter(Boolean),
    save: ({ name, price, cost, opening }) => record('product', {
      productId: bread?.id ?? crypto.randomUUID(), name: name.trim(),
      price: parsePeso(price), cost: parsePeso(cost), hidden: bread?.hidden ?? false,
      ...(!bread && { opening: opening.trim() === '' ? 0 : /^\d{1,6}$/.test(opening.trim()) ? Number(opening) : NaN }),
    }),
  });
}
