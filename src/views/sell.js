import { choice, field, h, openForm, toast } from '../dom.js';
import { formatPeso, parsePeso, toInput } from '../money.js';
import { periodOf, summarize } from '../reports.js';
import { dayOf } from '../dates.js';
import { getEvents, getState, record } from '../store.js';
import { openBread, openBreads, openPieces } from './breads.js';
import { payQr } from './payqr.js';

const cart = new Map(); // productId -> pieces
let tier = 'retail'; // which price this sale uses: 'retail' or 'wholesale'
const agreed = new Map(); // productId -> wholesale price typed for this sale only

function emptyCart() {
  cart.clear();
  agreed.clear();
  tier = 'retail';
}

// Text that is not an amount counts as 0, which the ledger refuses to save.
const wholesalePrice = (bread) =>
  (agreed.has(bread.id) ? parsePeso(agreed.get(bread.id)) ?? 0 : bread.wholesale);

const cartLines = () => {
  const { products } = getState();
  return [...cart].filter(([id]) => products.has(id)).map(([id, qty]) => {
    const bread = products.get(id);
    // Name and price are copied into the sale, so changing a price later does
    // not change old reports.
    const price = tier === 'wholesale' ? wholesalePrice(bread) : bread.price;
    return { productId: id, name: bread.name, price, qty };
  });
};
const cartTotal = () => cartLines().reduce((sum, l) => sum + l.price * l.qty, 0);

export function sellView(render) {
  const { products, voided } = getState();
  const breads = [...products.values()].filter((p) => !p.hidden);
  const today = summarize(getEvents(), voided, periodOf('day', new Date()));

  const change = (bread, by) => {
    const next = (cart.get(bread.id) ?? 0) + by;
    if (next > bread.stock) {
      if (bread.stock === 0) openPieces(bread);
      else toast(`Only ${bread.stock} ${bread.name} left.`);
      return;
    }
    if (next === 0) cart.delete(bread.id);
    else cart.set(bread.id, next);
    render();
  };

  return h('div.page.sell', {},
    h('header.top', {},
      h('div', {}, h('h1', {}, 'Sell'), h('p', {}, `${formatPeso(today.sales)} sold today`)),
      h('div.actions', {},
        products.size > 0 && h('button', { type: 'button', 'data-key': 'edit', onclick: openBreads }, 'Edit breads'),
        h('button.primary', { type: 'button', 'data-key': 'add', onclick: () => openBread() }, 'Add bread'))),
    breads.length === 0
      ? h('p.empty', {}, 'No breads for sale yet. Tap Add bread.')
      : h('ul.menu.card', {}, breads.map((bread) =>
        menuRow(bread, cart.get(bread.id) ?? 0, (by) => change(bread, by)))),
    orderPanel(render));
}

function menuRow(bread, inCart, change) {
  const left = bread.stock - inCart;
  const low = left > 0 && left <= bread.trayFull * 0.2;
  const stock = left > 0 ? `${left} left` : inCart ? 'None left' : 'Sold out';
  return h(left === 0 && !inCart ? 'li.out' : 'li', {},
    h('button.bread', { type: 'button', 'data-key': bread.id, onclick: () => change(1) },
      h('b', {}, bread.name),
      h('small', {}, formatPeso(bread.price), h(low ? 'span.low' : 'span', {}, stock))),
    h('span.stepper', {},
      inCart > 0 && h('button', { type: 'button', 'data-key': `less-${bread.id}`, 'aria-label': `One less ${bread.name}`, onclick: () => change(-1) }, '−'),
      inCart > 0 && h('b', { 'aria-label': `${inCart} in this sale` }, inCart),
      h('button.add', { type: 'button', 'data-key': `more-${bread.id}`, 'aria-label': `Add ${bread.name}`, onclick: () => change(1) }, '+')));
}

/** On a phone this is a bar above the menu. On a wide screen it lists the sale. */
function orderPanel(render) {
  const lines = cartLines();
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  if (count === 0) {
    return h('aside.order.none', {}, h('h2', {}, 'Current sale'), h('p.empty', {}, 'Choose a bread to start.'));
  }
  return h('aside.order', {},
    h('h2', {}, tier === 'wholesale' ? 'Current sale, wholesale' : 'Current sale'),
    h('ul', {}, lines.map((l) => h('li', {},
      h('span', {}, `${l.qty} × ${l.name}`), h('b', {}, formatPeso(l.price * l.qty))))),
    h('button.primary.charge', { type: 'button', 'data-key': 'charge', onclick: () => openCharge(render) },
      h('span', {}, `Charge ${count} ${count === 1 ? 'piece' : 'pieces'}`),
      h('strong', {}, formatPeso(cartTotal()))),
    h('button.clear', { type: 'button', onclick: () => { emptyCart(); render(); } }, 'Clear'));
}

function openCharge(render) {
  const { customers } = getState();
  const lines = h('ul.lines');
  const details = h('div');
  const total = h('strong.total');
  const change = h('p.change', { role: 'status' });
  let method = 'cash';
  let dialog;

  const drawChange = () => {
    const received = parsePeso(details.querySelector('[name=received]')?.value ?? '');
    const enough = method === 'cash' && received !== null && received >= cartTotal();
    change.textContent = enough ? `Change ${formatPeso(received - cartTotal())}` : '';
  };

  const drawLines = () => {
    const step = (line, by) => {
      const next = line.qty + by;
      const { stock } = getState().products.get(line.productId);
      if (next > stock) return;
      if (next === 0) cart.delete(line.productId);
      else cart.set(line.productId, next);
      render();
      if (cart.size === 0) {
        emptyCart();
        dialog.close();
      }
      else drawLines();
    };
    const key = document.activeElement?.dataset?.key;
    const eachPrice = (line) => {
      if (tier === 'retail') return h('small', {}, `${formatPeso(line.price)} each`);
      return h('label.each', {}, '₱', h('input', {
        'data-key': `price-${line.productId}`, inputmode: 'decimal', autocomplete: 'off',
        'aria-label': `Wholesale price for one ${line.name}`,
        value: agreed.get(line.productId) ?? toInput(line.price),
        oninput: (e) => {
          agreed.set(line.productId, e.target.value);
          e.target.closest('li').querySelector('.amount').textContent =
            formatPeso(cartLines().find((l) => l.productId === line.productId).price * line.qty);
          total.textContent = formatPeso(cartTotal());
          drawChange();
          render();
        },
      }), 'each');
    };
    lines.replaceChildren(...cartLines().map((line) => h('li', {},
      h('span', {}, line.name, eachPrice(line)),
      h('span.stepper', {},
        h('button', { type: 'button', 'data-key': `less-${line.productId}`, 'aria-label': `One less ${line.name}`, onclick: () => step(line, -1) }, '−'),
        h('b', {}, line.qty),
        h('button', { type: 'button', 'data-key': `more-${line.productId}`, 'aria-label': `One more ${line.name}`, onclick: () => step(line, 1) }, '+')),
      h('span.amount', {}, formatPeso(line.price * line.qty)))));
    if (key) lines.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus();
    total.textContent = formatPeso(cartTotal());
    drawChange();
  };

  const drawDetails = () => {
    if (method === 'cash') {
      details.replaceChildren(field('Cash received',
        { name: 'received', inputmode: 'decimal', oninput: drawChange }, 'Leave blank if the amount is exact.'));
    } else if (method === 'gcash') {
      details.replaceChildren(h('div.gcash', {}, payQr(),
        field('GCash reference number', { name: 'ref', inputmode: 'numeric' }, 'Optional.')));
    } else if (customers.size === 0) {
      details.replaceChildren(h('p.hint', {}, 'No customers yet. Add one in Utang first.'));
    } else {
      details.replaceChildren(h('div.fields', {}, h('div.field', {},
        h('label', { for: 'f-customer' }, 'Customer'),
        h('select', { id: 'f-customer', name: 'customerId' },
          h('option', { value: '' }, 'Choose a customer'),
          [...customers.values()].sort((a, b) => a.name.localeCompare(b.name)).map((c) =>
            h('option', { value: c.id }, `${c.name}, can take ${formatPeso(Math.max(0, c.limit - c.balance))}`)))),
      field('Date of utang', { name: 'utangOn', type: 'date', value: dayOf(new Date()), max: dayOf(new Date()) })));
    }
    drawChange();
  };

  dialog = openForm({
    title: 'Charge',
    action: 'Save sale',
    body: [
      choice('Price', 'tier', [['retail', 'Retail'], ['wholesale', 'Wholesale']], tier,
        (e) => { tier = e.target.value; render(); drawLines(); }),
      lines,
      h('p.sum', {}, 'Total', total),
      choice('Paid with', 'method', [['cash', 'Cash'], ['gcash', 'GCash'], ['utang', 'Utang']], method,
        (e) => { method = e.target.value; drawDetails(); }),
      details,
      change,
    ],
    save: async (values) => {
      const sale = { lines: cartLines(), method, tier };
      const due = cartTotal();
      if (method === 'cash') {
        sale.received = values.received.trim() === '' ? due : parsePeso(values.received);
        if (sale.received === null) return 'Enter the cash received as an amount, like 100 or 50.25.';
      }
      if (method === 'gcash') sale.ref = values.ref.trim();
      if (method === 'utang') {
        sale.customerId = values.customerId ?? '';
        sale.utangOn = values.utangOn ?? dayOf(new Date());
      }
      const problem = await record('sale', sale);
      if (problem) return problem;
      emptyCart();
      render();
      const back = method === 'cash' ? sale.received - due : 0;
      toast(back > 0 ? `Sale saved. Change ${formatPeso(back)}` : 'Sale saved.');
      return null;
    },
  });
  drawLines();
  drawDetails();
}
