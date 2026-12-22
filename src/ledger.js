import { dayOf, isDay } from './dates.js';
import { readQrPh } from './qrph.js';

// The ledger is the heart of the app.
//
// Nothing is ever edited or deleted. Every action (a sale, a payment, a baked
// batch) is an event added to the end of a list. Stock and utang balances are
// not saved anywhere: fold() works them out by replaying the list. A mistake is
// corrected by adding a "void" event that cancels an earlier one, so the
// history always explains the current numbers.

const VOIDABLE = new Set(['sale', 'payment', 'baked', 'spoiled', 'expense', 'gcashSent', 'utang', 'bought', 'used']);

export const isVoidable = (event) => VOIDABLE.has(event.type);

export const saleTotal = (sale) =>
  sale.lines.reduce((sum, line) => sum + line.price * line.qty, 0);

/** The day an utang was taken. Older records use the day they were saved. */
export const utangDay = (event) => event.utangOn ?? dayOf(new Date(event.at));

/**
 * The day of the oldest utang that is not fully paid, or null. Payments settle
 * the oldest utang first.
 */
export function owedSince(events, voided, customerId) {
  const mine = events.filter((e) => e.customerId === customerId && !voided.has(e.id));
  let paid = mine.filter((e) => e.type === 'payment').reduce((sum, e) => sum + e.amount, 0);
  const taken = mine.filter((e) => e.type === 'utang' || e.type === 'sale')
    .map((e) => ({ day: utangDay(e), amount: e.type === 'sale' ? saleTotal(e) : e.amount }))
    .sort((a, b) => a.day.localeCompare(b.day));
  for (const { day, amount } of taken) {
    if (amount > paid) return day;
    paid -= amount;
  }
  return null;
}

/** Replays every event and returns the current state of the shop. */
export function fold(events) {
  const voided = new Set(events.filter((e) => e.type === 'void').map((e) => e.targetId));
  const products = new Map();
  const customers = new Map();
  const ingredients = new Map();
  let gcashQr = '';

  for (const e of events) {
    if (voided.has(e.id)) continue;

    switch (e.type) {
      case 'product': {
        const current = products.get(e.productId) 
          ?? { id: e.productId, stock: e.opening ?? 0, trayFull: e.opening ?? 0 };
        products.set(e.productId, {
          ...current,
          name: e.name,
          price: e.price,
          // Early records kept this under "cost". Without one, wholesale is the usual price.
          wholesale: (e.wholesale ?? e.cost) || e.price,
          hidden: Boolean(e.hidden),
        });
        break;
      }
      case 'customer': {
        const current = customers.get(e.customerId) ?? { id: e.customerId, balance: 0 };
        customers.set(e.customerId, { ...current, name: e.name, limit: e.limit });
        break;
      }
      case 'baked': {
        const product = products.get(e.productId);
        product.stock += e.qty;
        product.trayFull = product.stock; // the tile drains from this level
        break;
      }
      case 'spoiled':
        products.get(e.productId).stock -= e.qty;
        break;
      case 'sale':
        for (const line of e.lines) products.get(line.productId).stock -= line.qty;
        if (e.method === 'utang') customers.get(e.customerId).balance += saleTotal(e);
        break;
      case 'utang':
        customers.get(e.customerId).balance += e.amount;
        break;
      case 'ingredient': {
        const current = ingredients.get(e.ingredientId) ?? { id: e.ingredientId, stock: e.opening ?? 0 };
        ingredients.set(e.ingredientId, {
          ...current, name: e.name, group: e.group, unit: e.unit, price: e.price, hidden: Boolean(e.hidden),
        });
        break;
      }
      case 'bought': {
        const item = ingredients.get(e.ingredientId);
        item.stock += e.qty;
        item.price = e.price; // the list always shows the latest price
        break;
      }
      case 'used':
        ingredients.get(e.ingredientId).stock -= e.qty;
        break;
      case 'payment':
        customers.get(e.customerId).balance -= e.amount;
        break;
      case 'gcashQr':
        gcashQr = e.text;
        break;
    }
  }
  return { products, customers, ingredients, voided, gcashQr };
}

const isCount = (n) => Number.isSafeInteger(n) && n > 0;
const isAmount = (n) => Number.isSafeInteger(n) && n >= 0;
const badDay = (event) => !isDay(event.utangOn) || event.utangOn > dayOf(new Date(event.at));
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Checks an event against the current shop before it is saved.
 * Returns a message to show the cashier, or null when the event is fine.
 */
export function validate(events, event) {
  const { products, customers, ingredients, voided } = fold(events);

  switch (event.type) {
    case 'product': {
      if (!event.name.trim()) return 'Enter the name of the bread.';
      if (!isAmount(event.price) || event.price === 0) return 'Enter a selling price above zero.';
      if (!isCount(event.wholesale)) return 'Enter a wholesale price above zero.';
      if (event.wholesale > event.price) return 'The wholesale price cannot be higher than the selling price.';
      if (!isAmount(event.opening ?? 0)) return 'Enter the pieces ready as a whole number.';
      const taken = [...products.values()].some(
        (p) => p.id !== event.productId && sameName(p.name, event.name));
      return taken ? `${event.name.trim()} is already on the list.` : null;
    }
    case 'customer': {
      if (!event.name.trim()) return 'Enter the customer’s name.';
      if (!isAmount(event.limit)) return 'Enter an utang limit, or 0 to stop new utang.';
      const taken = [...customers.values()].some(
        (c) => c.id !== event.customerId && sameName(c.name, event.name));
      return taken ? `${event.name.trim()} is already on the list.` : null;
    }
    case 'baked':
      if (!products.has(event.productId)) return 'That bread is not on the list.';
      return isCount(event.qty) ? null : 'Enter how many pieces, as a whole number.';
    case 'spoiled': {
      const product = products.get(event.productId);
      if (!product) return 'That bread is not on the list.';
      if (!isCount(event.qty)) return 'Enter how many pieces, as a whole number.';
      return event.qty > product.stock ? `Only ${product.stock} left in stock.` : null;
    }
    case 'sale': {
      if (event.lines.length === 0) return 'Add at least one bread to the sale.';
      const wanted = new Map();
      for (const line of event.lines) {
        if (!isCount(line.qty)) return 'Each quantity must be a whole number.';
        if (!isCount(line.price)) return `Enter a price for ${line.name}, like 5 or 4.50.`;
        wanted.set(line.productId, (wanted.get(line.productId) ?? 0) + line.qty);
      }
      for (const [productId, qty] of wanted) {
        const product = products.get(productId);
        if (!product) return 'That bread is not on the list.';
        if (qty > product.stock) return `Only ${product.stock} ${product.name} left in stock.`;
      }
      const total = saleTotal(event);
      if (event.method === 'cash' && event.received < total) {
        return 'The cash received is less than the total.';
      }
      if (event.method === 'utang') {
        const customer = customers.get(event.customerId);
        if (!customer) return 'Choose who is taking this on utang.';
        if (event.utangOn !== undefined && badDay(event)) return 'Enter the date of the utang. It cannot be in the future.';
        if (customer.balance + total > customer.limit) {
          return `This goes over ${customer.name}’s utang limit.`;
        }
      }
      return null;
    }
    case 'utang': {
      const customer = customers.get(event.customerId);
      if (!customer) return 'Choose who is taking this on utang.';
      if (!isCount(event.amount)) return 'Enter an amount above zero.';
      if (badDay(event)) return 'Enter the date of the utang. It cannot be in the future.';
      return customer.balance + event.amount > customer.limit
        ? `This goes over ${customer.name}’s utang limit.` : null;
    }
    case 'ingredient': {
      if (!event.name.trim()) return 'Enter the name of the ingredient.';
      if (!isCount(event.price)) return 'Enter a price above zero.';
      if (!isAmount(event.opening ?? 0)) return 'Enter how much you have, like 5 or 2.5.';
      const taken = [...ingredients.values()].some(
        (i) => !i.hidden && i.id !== event.ingredientId && sameName(i.name, event.name));
      return taken ? `${event.name.trim()} is already on the list.` : null;
    }
    case 'bought':
      if (!ingredients.has(event.ingredientId)) return 'That ingredient is not on the list.';
      if (!isCount(event.qty)) return 'Enter how much you bought, like 5 or 2.5.';
      return isCount(event.price) ? null : 'Enter a price above zero.';
    case 'used': {
      const item = ingredients.get(event.ingredientId);
      if (!item) return 'That ingredient is not on the list.';
      if (!isCount(event.qty)) return 'Enter how much was used, like 5 or 2.5.';
      return event.qty > item.stock ? 'That is more than you have left.' : null;
    }
    case 'payment': {
      const customer = customers.get(event.customerId);
      if (!customer) return 'Choose who is paying.';
      if (!isCount(event.amount)) return 'Enter an amount above zero.';
      return event.amount > customer.balance ? 'That is more than the customer owes.' : null;
    }
    case 'expense':
    case 'gcashSent':
      return isCount(event.amount) ? null : 'Enter an amount above zero.';
    case 'gcashQr':
      return event.text === '' || readQrPh(event.text) ? null : 'That is not a GCash or QR Ph code.';
    case 'void': {
      const target = events.find((e) => e.id === event.targetId);
      if (!target || !isVoidable(target)) return 'That record cannot be voided.';
      if (voided.has(target.id)) return 'That record is already voided.';
      // Replay history as if the target never happened. If the result is
      // impossible, a later record depends on it.
      const after = fold([...events, event]);
      if ([...after.products.values()].some((p) => p.stock < 0)) {
        return 'Some of this batch is already sold. Void those sales first.';
      }
      if ([...after.ingredients.values()].some((i) => i.stock < 0)) {
        return 'Some of this is already used. Void that record first.';
      }
      if ([...after.customers.values()].some((c) => c.balance < 0)) {
        return 'This utang is already paid. Void the payment first.';
      }
      return null;
    }
    default:
      return 'Unknown kind of record.';
  }
}
