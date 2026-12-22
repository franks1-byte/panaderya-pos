import { choice, field, h, openForm, toast } from '../dom.js';
import { formatPeso, parsePeso } from '../money.js';
import { periodOf, summarize } from '../reports.js';
import { openScanner, qrImage, readBreadCode } from '../qr.js';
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

  const change = (bread, by) => {
    const next = (cart.get(bread.id) ?? 0) + by;
    if (next > bread.stock) {
      toast(noMore(bread));
      return;
    }
    if (next === 0) cart.delete(bread.id);
    else cart.set(bread.id, next);
    render();
  };

  return h('div.page.sell', {},
    h('header.top', {},
      h('div', {}, h('h1', {}, 'Sell'), h('p', {}, `${formatPeso(today.sales)} sold today`)),
      h('button', { type: 'button', 'data-key': 'scan', onclick: () => scan(render) }, 'Scan QR')),
    breads.length === 0
      ? h('p.empty', {}, 'No breads yet. Add one in Stock.')
      : h('ul.menu.card', {}, breads.map((bread) =>
        menuRow(bread, cart.get(bread.id) ?? 0, (by) => change(bread, by)))),
    orderPanel(render));
}

const noMore = (bread) =>
  (bread.stock ? `Only ${bread.stock} ${bread.name} left.` : `${bread.name} is sold out.`);

/** Each scanned bread adds one piece. The camera stays open for the next one. */
function scan(render) {
  openScanner({
    title: 'Scan bread',
    hint: 'Point the camera at a bread’s QR code.',
    onCode: (text) => {
      const bread = getState().products.get(readBreadCode(text));
      if (!bread || bread.hidden) return 'That QR code is not for a bread you sell.';
      const next = (cart.get(bread.id) ?? 0) + 1;
      if (next > bread.stock) return noMore(bread);
      cart.set(bread.id, next);
      render();
      return `${bread.name} added. ${next} in this sale.`;
    },
  });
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
    h('h2', {}, 'Current sale'),
    h('ul', {}, lines.map((l) => h('li', {},
      h('span', {}, `${l.qty} × ${l.name}`), h('b', {}, formatPeso(l.price * l.qty))))),
    h('button.primary.charge', { type: 'button', 'data-key': 'charge', onclick: () => openCharge(render) },
      h('span', {}, `Charge ${count} ${count === 1 ? 'piece' : 'pieces'}`),
      h('strong', {}, formatPeso(cartTotal()))),
    h('button.clear', { type: 'button', onclick: () => { cart.clear(); render(); } }, 'Clear'));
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
      const { gcashQr } = getState();
      details.replaceChildren(h('div.gcash', {},
        gcashQr
          ? [qrImage(gcashQr, 'Your GCash QR code'), h('p', {}, 'Ask the customer to scan this and send the total.')]
          : h('p.hint', {}, 'To show your GCash QR code here, add it in Reports.'),
        field('GCash reference number', { name: 'ref', inputmode: 'numeric' }, 'Optional.')));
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
