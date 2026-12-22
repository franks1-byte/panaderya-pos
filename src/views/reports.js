import { signOut } from '../account.js';
import { makeBackup, readBackup } from '../backup.js';
import { choice, field, h, openForm, openSheet, toast } from '../dom.js';
import { isVoidable, saleTotal } from '../ledger.js';
import { formatPeso, parsePeso } from '../money.js';
import { openScanner, qrImage } from '../qr.js';
import { readQrPh } from '../qrph.js';
import { dailySales, periodOf, shiftPeriod, summarize } from '../reports.js';
import { getEvents, getMode, getState, record, replaceAll } from '../store.js';

let kind = 'day';
let date = new Date();

const fmt = (options) => new Intl.DateTimeFormat('en-PH', options);
const longDay = fmt({ weekday: 'long', month: 'long', day: 'numeric' });
const shortDay = fmt({ month: 'short', day: 'numeric' });
const month = fmt({ month: 'long', year: 'numeric' });
const time = fmt({ month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function periodName({ start, end }) {
  if (kind === 'month') return month.format(start);
  if (kind === 'week') return `${shortDay.format(start)} to ${shortDay.format(shiftPeriod('day', end, -1))}`;
  return start.getTime() === periodOf('day', new Date()).start.getTime() ? 'Today' : longDay.format(start);
}

export function reportsView(render) {
  const events = getEvents();
  const { voided } = getState();
  const period = periodOf(kind, date);
  const sum = summarize(events, voided, period);
  const step = (by) => () => { date = shiftPeriod(kind, date, by); render(); };
  const line = (label, amount, tag = 'div') => h(tag, {}, h('dt', {}, label), h('dd', {}, formatPeso(amount)));

  return h('div.page', {},
    h('header.top', {}, h('h1', {}, 'Reports')),
    choice('Show', 'kind', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], kind, (e) => {
      kind = e.target.value;
      date = new Date();
      render();
      document.querySelector(`[name=kind][value=${kind}]`).focus();
    }),
    h('div.period', {},
      h('button', { type: 'button', 'data-key': 'before', 'aria-label': `Earlier ${kind}`, onclick: step(-1) }, '‹'),
      h('h2', {}, periodName(period)),
      h('button', { type: 'button', 'data-key': 'after', 'aria-label': `Later ${kind}`, disabled: period.end > new Date(), onclick: step(1) }, '›')),
    h('section.takings', {},
      h('p.profit', {}, h('span', {}, sum.profit < 0 ? 'Loss' : 'Profit'), h('strong', {}, formatPeso(Math.abs(sum.profit)))),
      chart(events, voided, period)),
    h('div.figures', {},
      h('section.card', {}, h('h3', {}, 'Income'), h('dl', {},
        line('Sales', sum.sales),
        line('Cost of bread sold', -sum.cost),
        line('Unsold or spoiled', -sum.spoiled),
        line('Expenses', -sum.expenses))),
      h('section.card', {}, h('h3', {}, 'Money in and out'), h('dl', {},
        line('Cash received', sum.cashIn),
        line('GCash received', sum.gcashIn),
        line('GCash sent', sum.gcashOut))),
      h('section.card', {}, h('h3', {}, 'Utang'), h('dl', {},
        line('Given', sum.utangGiven),
        line('Paid back', sum.utangPaid))),
      sum.best.length > 0 && h('section.card', {}, h('h3', {}, 'Best sellers'), h('dl', {},
        sum.best.map((b) => h('div', {}, h('dt', {}, b.name), h('dd', {}, `${b.qty.toLocaleString('en-PH')} pcs`)))))),
    h('div.actions.stack', {},
      h('button', { type: 'button', onclick: addExpense }, 'Add expense'),
      h('button', { type: 'button', onclick: addGcashSent }, 'Record GCash sent'),
      h('button', { type: 'button', onclick: () => openRecords(period) }, 'See records or fix a mistake'),
      h('button', { type: 'button', onclick: openGcashQr }, 'GCash QR code'),
      h('button', { type: 'button', onclick: openBackup }, 'Back up or clear data'),
      getMode() === 'shop' && h('button', { type: 'button', onclick: signOut }, 'Sign out')));
}

/** Sales per day. The day view shows its whole week, with that day filled in. */
function chart(events, voided, period) {
  const days = dailySales(events, voided, kind === 'day' ? periodOf('week', date) : period);
  const top = Math.max(...days.map((d) => d.sales));
  if (top === 0) return null;
  const label = (d) => `${shortDay.format(d.day)}: ${formatPeso(d.sales)}`;
  return h('figure.chart', {},
    h('ol', {}, days.map((d) => h('li', {
      '--size': `${(d.sales / top) * 100}%`,
      class: d.day >= period.start && d.day < period.end ? 'on' : null,
      title: label(d), 'aria-label': label(d),
    }, h('i'), h('span', { 'aria-hidden': 'true' },
      days.length > 7 ? (d.day.getDate() % 5 === 0 || d.day.getDate() === 1 ? d.day.getDate() : '')
        : fmt({ weekday: 'short' }).format(d.day))))),
    h('figcaption', {}, `Sales each day. Highest is ${formatPeso(top)}.`));
}

function addExpense() {
  openForm({
    title: 'Add expense', action: 'Save expense', done: 'Expense saved.',
    body: [
      h('p.hint', {}, 'For rent, LPG, electricity and wages. Leave out ingredients already counted in the cost of each bread.'),
      field('What for', { name: 'note' }),
      field('Amount', { name: 'amount', inputmode: 'decimal' }),
      choice('Paid with', 'method', [['cash', 'Cash'], ['gcash', 'GCash']], 'cash'),
    ],
    save: ({ note, amount, method }) => record('expense', { note: note.trim(), amount: parsePeso(amount), method }),
  });
}

function addGcashSent() {
  openForm({
    title: 'Record GCash sent', action: 'Save GCash sent', done: 'GCash sent saved.',
    body: [
      h('p.hint', {}, 'For moving money out of GCash. It does not lower your profit. To pay a bill, use Add expense.'),
      field('Sent to', { name: 'note' }),
      field('Amount', { name: 'amount', inputmode: 'decimal' }),
    ],
    save: ({ note, amount }) => record('gcashSent', { note: note.trim(), amount: parsePeso(amount) }),
  });
}

function openGcashQr() {
  const { gcashQr } = getState();
  const add = () => {
    sheet.close();
    openScanner({
      title: 'Scan your GCash QR',
      hint: 'In GCash, open your QR code and save it. Then scan it, or use the saved photo.',
      onCode: async (text, close) => {
        const code = readQrPh(text);
        const problem = await record('gcashQr', { text });
        if (problem) return problem;
        close();
        toast(code.name ? `GCash QR saved for ${code.name}.` : 'GCash QR saved.');
        return '';
      },
    });
  };
  const sheet = openSheet('GCash QR code',
    gcashQr && qrImage(gcashQr, 'Your GCash QR code'),
    gcashQr && h('p.sum', {}, 'Pays', h('b', {}, readQrPh(gcashQr)?.name || 'Name not shown')),
    h('p.hint', {}, gcashQr
      ? 'Customers see this when you choose GCash. Send ₱1 to it first to check that it reaches you.'
      : 'Add your own GCash QR code so customers can scan it when they pay.'),
    h('div.actions.stack', {},
      h('button.primary', { type: 'button', onclick: add }, gcashQr ? 'Change QR code' : 'Add QR code'),
      gcashQr && h('button', {
        type: 'button',
        onclick: async () => {
          const problem = await record('gcashQr', { text: '' });
          sheet.close();
          toast(problem ?? 'GCash QR removed.');
        },
      }, 'Remove')));
}

function describe(e) {
  const { products, customers } = getState();
  const pays = { cash: 'cash', gcash: 'GCash', utang: 'utang' }[e.method];
  switch (e.type) {
    case 'sale': {
      const who = e.method === 'utang' ? `${customers.get(e.customerId).name}, utang` : pays;
      return [e.lines.map((l) => `${l.qty} ${l.name}`).join(', '), `Sale, ${who}`, formatPeso(saleTotal(e))];
    }
    case 'payment': return [customers.get(e.customerId).name, `Utang payment, ${pays}`, formatPeso(e.amount)];
    case 'baked': return [products.get(e.productId).name, 'Baked', `+${e.qty} pcs`];
    case 'spoiled': return [products.get(e.productId).name, 'Unsold or spoiled', `-${e.qty} pcs`];
    case 'expense': return [e.note || 'Expense', `Expense, ${pays}`, formatPeso(-e.amount)];
    default: return [e.note || 'GCash', 'GCash sent', formatPeso(-e.amount)];
  }
}

function openRecords(period) {
  const events = getEvents();
  const { voided } = getState();
  const shown = events.filter((e) => isVoidable(e) && new Date(e.at) >= period.start && new Date(e.at) < period.end).reverse();
  const problem = h('p.problem', { role: 'alert' });

  const sheet = openSheet(`Records, ${periodName(period)}`,
    h('p.hint', {}, 'Voiding cancels a record but keeps it on this list.'),
    problem,
    shown.length === 0 ? h('p.empty', {}, 'Nothing recorded.') : h('ul.list', {}, shown.map((e) => {
      const [title, what, amount] = describe(e);
      const gone = voided.has(e.id);
      // Voiding takes two taps, so a slip of the thumb does nothing.
      const button = h('button.small', {
        type: 'button', 'aria-label': `Void ${title}`,
        onclick: async () => {
          if (!button.classList.contains('sure')) {
            button.classList.add('sure');
            button.textContent = 'Tap to void';
            button.setAttribute('aria-label', `Tap again to void ${title}`);
            return;
          }
          const result = await record('void', { targetId: e.id });
          if (result) {
            problem.textContent = result;
            problem.scrollIntoView({ block: 'center' });
            button.classList.remove('sure');
            button.textContent = 'Void';
            return;
          }
          sheet.close();
          toast('Record voided.');
          openRecords(period);
        },
      }, 'Void');
      return h(gone ? 'li.row.gone' : 'li.row', {},
        h('span', {}, h('b', {}, title), h('small', {}, `${what}, ${time.format(new Date(e.at))}`)),
        h('span.amount', {}, amount),
        gone ? h('small', {}, 'Voided') : button);
    })));
}

function openBackup() {
  const problem = h('p.problem', { role: 'alert' });
  const pick = h('input', {
    type: 'file', accept: 'application/json,.json', id: 'restore',
    onchange: async () => {
      try {
        const events = readBackup(await pick.files[0].text());
        sheet.close();
        confirmReplace(`Restore ${events.length.toLocaleString('en-PH')} records?`, 'Restore backup', events, 'Backup restored.');
      } catch (error) {
        problem.textContent = error.message;
        pick.value = '';
      }
    },
  });
  const sheet = openSheet('Back up or clear data',
    h('p.hint', {}, 'Records are saved online in your account. A backup file is an extra copy for you to keep.'),
    h('div.actions.stack', {},
      h('button.primary', { type: 'button', onclick: download }, 'Save backup file'),
      h('label.button', { for: 'restore' }, 'Restore a backup file', pick),
      h('button', {
        type: 'button',
        onclick: () => { sheet.close(); confirmReplace('Clear everything?', 'Clear all records', [], 'All records cleared.'); },
      }, 'Clear all records')),
    problem);
}

function download() {
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const url = URL.createObjectURL(new Blob([makeBackup(getEvents())], { type: 'application/json' }));
  h('a', { href: url, download: `panaderya-${day}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Backup file saved.');
}

function confirmReplace(title, action, events, done) {
  openForm({
    title, action, done,
    body: h('p', {}, 'This replaces every record in this bakery and cannot be undone.'),
    save: () => replaceAll(events),
  });
}
