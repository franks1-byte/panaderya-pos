import { breadArt } from '../art.js';
import { choice, field, h, openForm, toast } from '../dom.js';
import { formatPeso, parsePeso } from '../money.js';
import { periodOf, summarize } from '../reports.js';
import { getEvents, getState, record } from '../store.js';

const cart = new Map(); // productId -> pieces

const cartLines = () => {
  const { products } = getState();
  return [...cart].filter(([id]) => products.has(id)).map(([id, qty]) => {
    const { name, price, cost } = products.get(id);
    // Name, price and cost are copied into the sale, so changing a price later
    // does not change old reports.
    return { productId: id, name, price, cost, qty };
  });
};
const cartTotal = () => cartLines().reduce((sum, l) => sum + l.price * l.qty, 0);

export function sellView(render) {
  const { products, voided } = getState();
  const breads = [...products.values()].filter((p) => !p.hidden);
  const today = summarize(getEvents(), voided, periodOf('day', new Date()));
  const count = [...cart.values()].reduce((a, b) => a + b, 0);

  const add = (bread) => {
    const inCart = cart.get(bread.id) ?? 0;
    if (inCart >= bread.stock) {
      toast(bread.stock ? `Only ${bread.stock} ${bread.name} left.` : `${bread.name} is sold out.`);
      return;
    }
    cart.set(bread.id, inCart + 1);
    render();
  };

  return h('div.page', {},
    h('header.top', {}, h('h1', {}, 'Sell'), h('p', {}, h('strong', {}, formatPeso(today.sales)), ' sold today')),
    breads.length === 0 && h('p.empty', {}, 'No breads yet. Add one in Stock.'),
    h('div.trays', {}, breads.map((bread) => tray(bread, cart.get(bread.id) ?? 0, () => add(bread)))),
    count > 0 && h('div.checkout', {},
      h('button', { type: 'button', onclick: () => { cart.clear(); render(); } }, 'Clear'),
      h('button.charge', { type: 'button', 'data-key': 'charge', onclick: () => openCharge(render) },
        h('span', {}, `Charge ${count} ${count === 1 ? 'piece' : 'pieces'}`),
        h('strong', {}, formatPeso(cartTotal())))));
}

/** A bread tile. The yellow level is how much of the last baked tray is left. */
function tray(bread, inCart, onclick) {
  const left = bread.stock - inCart;
  const fill = bread.trayFull > 0 ? Math.max(0, left / bread.trayFull) : 0;
  const soldOut = left === 0 && !inCart;
  const low = left > 0 && fill <= 0.2;
  return h(soldOut ? 'button.tray.out' : 'button.tray', {
    type: 'button', onclick, 'data-key': bread.id, '--fill': fill.toFixed(3),
    'aria-label': `${bread.name}, ${formatPeso(bread.price)}, ${left} left${inCart ? `, ${inCart} in this sale` : ''}`,
  },
    breadArt(bread.name),
    h('span.name', {}, bread.name),
    h('span.price', {}, formatPeso(bread.price)),
    h(low ? 'span.left.low' : 'span.left', {}, soldOut ? 'Sold out' : `${left} left`),
    inCart > 0 && h('span.badge', {}, inCart));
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
      if (cart.size === 0) dialog.close();
      else drawLines();
    };
    const key = document.activeElement?.dataset?.key;
    lines.replaceChildren(...cartLines().map((line) => h('li', {},
      h('span', {}, line.name),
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
      details.replaceChildren(field('GCash reference number', { name: 'ref', inputmode: 'numeric' }, 'Optional.'));
    } else if (customers.size === 0) {
      details.replaceChildren(h('p.hint', {}, 'No customers yet. Add one in Utang first.'));
    } else {
      details.replaceChildren(h('div.field', {},
        h('label', { for: 'f-customer' }, 'Customer'),
        h('select', { id: 'f-customer', name: 'customerId' },
          h('option', { value: '' }, 'Choose a customer'),
          [...customers.values()].sort((a, b) => a.name.localeCompare(b.name)).map((c) =>
            h('option', { value: c.id }, `${c.name}, can take ${formatPeso(Math.max(0, c.limit - c.balance))}`)))));
    }
    drawChange();
  };

  dialog = openForm({
    title: 'Charge',
    action: 'Save sale',
    body: [
      lines,
      h('p.sum', {}, 'Total', total),
      choice('Paid with', 'method', [['cash', 'Cash'], ['gcash', 'GCash'], ['utang', 'Utang']], method,
        (e) => { method = e.target.value; drawDetails(); }),
      details,
      change,
    ],
    save: async (values) => {
      const sale = { lines: cartLines(), method };
      const due = cartTotal();
      if (method === 'cash') {
        sale.received = values.received.trim() === '' ? due : parsePeso(values.received);
        if (sale.received === null) return 'Enter the cash received as an amount, like 100 or 50.25.';
      }
      if (method === 'gcash') sale.ref = values.ref.trim();
      if (method === 'utang') sale.customerId = values.customerId ?? '';
      const problem = await record('sale', sale);
      if (problem) return problem;
      cart.clear();
      render();
      const back = method === 'cash' ? sale.received - due : 0;
      toast(back > 0 ? `Sale saved. Change ${formatPeso(back)}` : 'Sale saved.');
      return null;
    },
  });
  drawLines();
  drawDetails();
}
