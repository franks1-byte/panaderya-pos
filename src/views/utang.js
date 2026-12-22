import { choice, field, h, openForm, openSheet } from '../dom.js';
import { saleTotal } from '../ledger.js';
import { formatPeso, parsePeso, toInput } from '../money.js';
import { getEvents, getState, record } from '../store.js';

const shortDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' });

export function utangView() {
  const { customers } = getState();
  const people = [...customers.values()].sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  const owed = people.reduce((sum, c) => sum + c.balance, 0);

  return h('div.page', {},
    h('header.top', {}, h('h1', {}, 'Utang'), h('p', {}, h('strong', {}, formatPeso(owed)), ' to collect')),
    people.length === 0 ? h('p.empty', {}, 'No customers yet. Add the people you trust with utang.') : h('ul.list.card', {}, people.map((c) => h('li', {},
      h('button.row', { type: 'button', 'data-key': c.id, onclick: () => openCustomer(c.id) },
        h('i.initial', { 'aria-hidden': 'true' }, [...c.name][0].toUpperCase()),
        h('span', {}, h('b', {}, c.name), h('small', {}, `Limit ${formatPeso(c.limit)}`)),
        h('span.amount', {}, c.balance ? formatPeso(c.balance) : 'Paid up'))))),
    h('button.primary', { type: 'button', onclick: () => editCustomer() }, 'Add customer'));
}

function openCustomer(id) {
  const customer = getState().customers.get(id);
  const { voided } = getState();
  let balance = 0;
  const history = getEvents()
    .filter((e) => e.customerId === id && !voided.has(e.id) && (e.type === 'sale' || e.type === 'payment'))
    .map((e) => {
      const change = e.type === 'sale' ? saleTotal(e) : -e.amount;
      balance += change;
      return { e, change, balance };
    })
    .reverse();

  const sheet = openSheet(customer.name,
    h('p.sum', {}, 'Owes', h('strong.total', {}, formatPeso(customer.balance))),
    h('div.actions', {},
      customer.balance > 0 && h('button.primary', { type: 'button', onclick: () => { sheet.close(); pay(customer); } }, 'Record payment'),
      h('button', { type: 'button', onclick: () => { sheet.close(); editCustomer(customer); } }, 'Edit')),
    history.length === 0 ? h('p.empty', {}, 'No utang yet.') : h('ul.list', {}, history.map(({ e, change, balance: after }) =>
      h('li.row', {},
        h('span', {},
          h('b', {}, e.type === 'sale' ? e.lines.map((l) => `${l.qty} ${l.name}`).join(', ') : `Paid by ${e.method === 'gcash' ? 'GCash' : 'cash'}`),
          h('small', {}, shortDate.format(new Date(e.at)))),
        h('span.amount', {}, `${change > 0 ? '+' : ''}${formatPeso(change)}`, h('small', {}, `Owed ${formatPeso(after)}`))))));
}

function pay(customer) {
  openForm({
    title: `Payment from ${customer.name}`,
    action: 'Save payment',
    done: 'Payment saved.',
    body: [
      field('Amount', { name: 'amount', inputmode: 'decimal', value: toInput(customer.balance) }, `Owes ${formatPeso(customer.balance)}. Part payment is fine.`),
      choice('Paid with', 'method', [['cash', 'Cash'], ['gcash', 'GCash']], 'cash'),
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
