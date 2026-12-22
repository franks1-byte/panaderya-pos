import { choice, field, h, openForm, openSheet } from '../dom.js';
import { dayOf, showDay } from '../dates.js';
import { owedSince, saleTotal, utangDay } from '../ledger.js';
import { formatPeso, parsePeso, toInput } from '../money.js';
import { getEvents, getState, record } from '../store.js';
import { openMyQr, payQr } from './payqr.js';

export function utangView() {
  const { customers, voided } = getState();
  const people = [...customers.values()].sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  const owed = people.reduce((sum, c) => sum + c.balance, 0);

  return h('div.page', {},
    h('header.top', {}, 
      h('div', {}, h('h1', {}, 'Utang'), h('p', {}, `${formatPeso(owed)} to collect`)),
      h('button', { type: 'button', 'data-key': 'qr', onclick: openMyQr }, 'My QR code')),
    people.length === 0 ? h('p.empty', {}, 'No customers yet. Add the people you trust with utang.') : h('ul.list.card', {}, people.map((c) => h('li', {},
      h('button.row', { type: 'button', 'data-key': c.id, onclick: () => openCustomer(c.id) },
        h('i.initial', { 'aria-hidden': 'true' }, [...c.name][0].toUpperCase()),
        h('span', {}, h('b', {}, c.name), h('small', {}, c.balance ? `Since ${showDay(owedSince(getEvents(), voided, c.id))}` : `Limit ${formatPeso(c.limit)}`)),
        h('span.amount', {}, c.balance ? formatPeso(c.balance) : 'Paid up'))))),
    h('button.primary', { type: 'button', onclick: () => editCustomer() }, 'Add customer'));
}

function openCustomer(id) {
  const customer = getState().customers.get(id);
  const { voided } = getState();
  let balance = 0;
  const history = getEvents()
    .filter((e) => e.customerId === id && !voided.has(e.id) && ['sale', 'utang', 'payment'].includes(e.type))
    .map((e) => {
      const change = e.type === 'sale' ? saleTotal(e) : e.type === 'utang' ? e.amount : -e.amount;
      balance += change;
      return { e, change, balance };
    })
    .reverse();

  const what = (e) => {
    if (e.type === 'sale') {
      const breads = e.lines.map((l) => `${l.qty} ${l.name}`).join(', ');
      return e.tier === 'wholesale' ? `${breads} (wholesale)` : breads;
    }
    if (e.type === 'utang') return e.note || 'Utang';
    return `Paid by ${e.method === 'gcash' ? 'GCash' : 'cash'}`;
  };

  const sheet = openSheet(customer.name,
    h('p.sum', {}, 'Owes', h('strong.total', {}, formatPeso(customer.balance))),
    customer.balance > 0 && h('p.sum', {}, 'Utang since', h('b', {}, showDay(owedSince(getEvents(), voided, id)))),
    h('div.actions', {},
      customer.balance > 0 && h('button.primary', { type: 'button', onclick: () => { sheet.close(); pay(customer); } }, 'Record payment'),
      h('button', { type: 'button', onclick: () => { sheet.close(); addUtang(customer); } }, 'Add utang'),
      h('button', { type: 'button', onclick: () => { sheet.close(); editCustomer(customer); } }, 'Edit')),
    history.length === 0 ? h('p.empty', {}, 'No utang yet.') : h('ul.list', {}, history.map(({ e, change, balance: after }) =>
      h('li.row', {},
        h('span', {},
          h('b', {}, what(e)),
          h('small', {}, showDay(e.type === 'payment' ? dayOf(new Date(e.at)) : utangDay(e)))),
        h('span.amount', {}, `${change > 0 ? '+' : ''}${formatPeso(change)}`, h('small', {}, `Owed ${formatPeso(after)}`))))));
}

function addUtang(customer) {
  const today = dayOf(new Date());
  openForm({
    title: `Utang of ${customer.name}`,
    action: 'Save utang',
    done: 'Utang saved.',
    body: [
      h('p.hint', {}, 'For utang from your notebook. For bread sold now, use Sell so the pieces go down too.'),
      field('Amount', { name: 'amount', inputmode: 'decimal' }),
      field('What was taken', { name: 'note' }, 'Optional.'),
      field('Date of utang', { name: 'utangOn', type: 'date', value: today, max: today }),
    ],
    save: ({ amount, note, utangOn }) =>
      record('utang', { customerId: customer.id, amount: parsePeso(amount), note: note.trim(), utangOn }),
  });
}

function pay(customer) {
  const qr = h('div.gcash');
  openForm({
    title: `Payment from ${customer.name}`,
    action: 'Save payment',
    done: 'Payment saved.',
    body: [
      field('Amount', { name: 'amount', inputmode: 'decimal', value: toInput(customer.balance) }, `Owes ${formatPeso(customer.balance)}. Part payment is fine.`),
      choice('Paid with', 'method', [['cash', 'Cash'], ['gcash', 'GCash']], 'cash',
        (e) => qr.replaceChildren(...(e.target.value === 'gcash' ? payQr() : []))),
      qr,
    ],
    save: ({ amount, method }) =>
      record('payment', { customerId: customer.id, amount: parsePeso(amount), method }),
  });
}

function editCustomer(customer) {
  openForm({
    title: customer ? 'Edit customer' : 'Add customer',
    action: 'Save customer',
    done: 'Customer saved.',
    body: [
      field('Name', { name: 'name', value: customer?.name }),
      field('Utang limit', { name: 'limit', inputmode: 'decimal', value: customer && toInput(customer.limit) }, 'The most this customer can owe at one time.'),
    ],
    save: ({ name, limit }) => record('customer', {
      customerId: customer?.id ?? crypto.randomUUID(), name: name.trim(), limit: parsePeso(limit),
    }),
  });
}
