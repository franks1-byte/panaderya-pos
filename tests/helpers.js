let n = 0;
const at = (date) => (date ?? new Date(2026, 11, 22, 9)).toISOString();

export const make = (type, fields, date) => ({ id: `e${n++}`, at: at(date), type, ...fields });

export const buttercup = () =>
  make('product', { productId: 'b', name: 'Buttercup', price: 1200, cost: 700 });
export const nena = (limit = 10000) =>
  make('customer', { customerId: 'n', name: 'Aling Nena', limit });
export const baked = (qty, date) => make('baked', { productId: 'b', qty }, date);
export const sale = (qty, more = {}, date) => make('sale', {
  lines: [{ productId: 'b', name: 'Buttercup', qty, price: 1200, cost: 700 }],
  method: 'cash', received: 1200 * qty, ...more,
}, date);
export const utang = (qty, date) => sale(qty, { method: 'utang', customerId: 'n' }, date);
export const payment = (amount, method = 'cash', date) =>
  make('payment', { customerId: 'n', amount, method }, date);
export const voidOf = (event) => make('void', { targetId: event.id });
