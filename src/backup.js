import { fold } from './ledger.js';

const FORMAT = 'panaderya-pos-backup';

export const makeBackup = (events) =>
  JSON.stringify({ format: FORMAT, version: 1, events }, null, 1);

/**
 * Reads a backup file. The records are checked before loading, so a damaged or
 * hand-edited file is refused as a whole instead of half loading.
 */
export function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a Panaderya backup.');
  }
  if (data?.format !== FORMAT || !Array.isArray(data.events)) {
    throw new Error('That file is not a Panaderya backup.');
  }
  const ids = new Set();
  data.events.forEach((e, i) => {
    const bad = (why) => new Error(`Record ${i + 1} in the backup is damaged. ${why}`);
    if (typeof e?.id !== 'string' || ids.has(e.id) || Number.isNaN(Date.parse(e.at))) {
      throw bad('Its ID or date is wrong.');
    }
    ids.add(e.id);
  });
  try {
    replay(data.events);
  } catch (error) {
    const why = error instanceof TypeError ? 'A record points to something missing.' : error.message;
    throw new Error(`The backup could not be read. ${why}`);
  }
  return data.events;
}

// Running validate() on each record would replay the list once per record,
// which is slow for a long history. Instead the shape of each record is checked
// first, and the final stock and balances once at the end.
function replay(events) {
  const seen = { product: new Set(), customer: new Set() };
  for (const e of events) {
    if (e.type === 'product') seen.product.add(e.productId);
    else if (e.type === 'customer') seen.customer.add(e.customerId);
    else if (e.type === 'sale') {
      const ok = Array.isArray(e.lines) && e.lines.every((l) => seen.product.has(l.productId)
        && Number.isSafeInteger(l.qty) && Number.isSafeInteger(l.price) && Number.isSafeInteger(l.cost));
      if (!ok || (e.method === 'utang' && !seen.customer.has(e.customerId))) {
        throw new Error('A sale is damaged.');
      }
    }
  }
  const { products, customers, ingredients } = fold(events);
  const broken = [...products.values()].some((p) => !(p.stock >= 0))
    || [...ingredients.values()].some((i) => !(i.stock >= 0))
    || [...customers.values()].some((c) => !(c.balance >= 0));
  if (broken) throw new Error('Its stock or utang does not add up.');
}
