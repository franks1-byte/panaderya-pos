// Ingredients: what is in the storeroom and what it costs.
import { choice, field, h, openForm, openSheet, toast } from '../dom.js';
import { formatPeso, parsePeso, toInput } from '../money.js';
import { costOf, formatQty, parseQty } from '../quantity.js';
import { getState, record } from '../store.js';

export const GROUPS = ['Flour and sugar', 'Eggs and dairy', 'Butter and oil', 'Yeast and flavoring', 'Fillings', 'Packaging', 'Other'];
const UNITS = ['kg', 'g', 'L', 'mL', 'pcs', 'pack', 'sack', 'tray', 'can'];

export function stockView() {
  const items = [...getState().ingredients.values()].filter((i) => !i.hidden)
    .sort((a, b) => a.name.localeCompare(b.name));
  const worth = items.reduce((sum, i) => sum + costOf(i.stock, i.price), 0);

  return h('div.page', {},
    h('header.top', {},
      h('div', {}, h('h1', {}, 'Stock'), h('p', {}, `Ingredients worth ${formatPeso(worth)}`)),
      h('button.primary', { type: 'button', onclick: () => editIngredient() }, 'Add ingredient')),
    items.length === 0 && h('p.empty', {}, 'No ingredients yet. Add flour, sugar, eggs and anything else you buy for baking.'),
    GROUPS.map((group) => [group, items.filter((i) => i.group === group)])
      .filter(([, list]) => list.length > 0)
      .map(([group, list]) => h('section.card.stock', {},
        h('table', {},
          h('caption', {}, group),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Item'), h('th', { scope: 'col' }, 'Left'), h('th', { scope: 'col' }, 'Price'))),
          h('tbody', {}, list.map((i) => h('tr', { onclick: () => openIngredient(i) },
            h('th', { scope: 'row' }, h('button.item', { type: 'button', 'data-key': i.id }, i.name)),
            h('td', {}, i.stock === 0 ? 'None' : `${formatQty(i.stock)} ${i.unit}`),
            h('td', {}, formatPeso(i.price), h('small', {}, `per ${i.unit}`)))))))));
}

function openIngredient(item) {
  const go = (next) => () => { sheet.close(); next(item); };
  const sheet = openSheet(item.name,
    h('p.sum', {}, 'Left', h('strong.total', {}, `${formatQty(item.stock)} ${item.unit}`)),
    h('p.sum', {}, 'Worth', h('b', {}, formatPeso(costOf(item.stock, item.price)))),
    h('div.actions.stack', {},
      h('button.primary', { type: 'button', onclick: go(buy) }, 'Add stock'),
      item.stock > 0 && h('button', { type: 'button', onclick: go(use) }, 'Record used'),
      h('button', { type: 'button', onclick: go(editIngredient) }, 'Edit name, group or price'),
      h('button', {
        type: 'button',
        onclick: async () => {
          const { id, name, group, unit, price } = item;
          const problem = await record('ingredient', { ingredientId: id, name, group, unit, price, hidden: true });
          sheet.close();
          toast(problem ?? `${name} removed from the list.`);
        },
      }, 'Remove from the list')));
}

function buy(item) {
  const total = h('p.change', { role: 'status' });
  const draw = (e) => {
    const { qty, price } = Object.fromEntries(new FormData(e.currentTarget));
    const amount = costOf(parseQty(qty) ?? 0, parsePeso(price) ?? 0);
    total.textContent = amount > 0 ? `Total ${formatPeso(amount)}` : '';
  };
  openForm({
    title: `Add ${item.name}`, action: 'Add to stock', done: 'Added to stock.',
    body: h('div.fields', {},
      field(`How many ${item.unit}`, { name: 'qty', inputmode: 'decimal' }),
      field(`Price for one ${item.unit}`, { name: 'price', inputmode: 'decimal', value: toInput(item.price) }),
      choice('Paid with', 'method', [['cash', 'Cash'], ['gcash', 'GCash']], 'cash'),
      total),
    save: ({ qty, price, method }) =>
      record('bought', { ingredientId: item.id, qty: parseQty(qty), price: parsePeso(price), method }),
  }).querySelector('form').addEventListener('input', draw);
}

function use(item) {
  openForm({
    title: `Used ${item.name}`, action: 'Take from stock', done: 'Stock updated.',
    body: field(`How many ${item.unit}`, { name: 'qty', inputmode: 'decimal' }, `${formatQty(item.stock)} ${item.unit} left.`),
    save: ({ qty }) => record('used', { ingredientId: item.id, qty: parseQty(qty) }),
  });
}

const select = (label, name, options, selected) => h('div.field', {},
  h('label', { for: `f-${name}` }, label),
  h('select', { id: `f-${name}`, name }, options.map((o) => h('option', { value: o, selected: o === selected }, o))));

function editIngredient(item) {
  openForm({
    title: item ? 'Edit ingredient' : 'Add ingredient',
    action: 'Save ingredient',
    done: 'Ingredient saved.',
    body: [
      field('Name', { name: 'name', value: item?.name }),
      select('Group', 'group', GROUPS, item?.group),
      // The unit stays fixed: 5 kg must not turn into 5 sacks.
      !item && select('Counted in', 'unit', UNITS),
      field(item ? `Price for one ${item.unit}` : 'Price for one kg, piece or pack', { name: 'price', inputmode: 'decimal', value: item && toInput(item.price) }),
      !item && field('How much you have now', { name: 'opening', inputmode: 'decimal' }, 'Leave blank if you have none.'),
    ].filter(Boolean),
    save: ({ name, group, unit, price, opening }) => record('ingredient', {
      ingredientId: item?.id ?? crypto.randomUUID(), name: name.trim(), group,
      unit: item?.unit ?? unit, price: parsePeso(price),
      ...(!item && { opening: opening.trim() === '' ? 0 : parseQty(opening) }),
    }),
  });
}
