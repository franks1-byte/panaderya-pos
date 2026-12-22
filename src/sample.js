// Made-up data so anyone can try the app. No real customers.
import { dayOf } from './dates.js';
import { fold, validate } from './ledger.js';

const BREADS = [ // name, selling price, wholesale price, pieces baked each day
  ['Pandesal', 300, 250, 150], ['Buttercup', 1200, 1000, 42], ['Spanish bread', 1000, 850, 42],
  ['Ensaymada', 2500, 2100, 16], ['Monay', 800, 650, 16], ['Cheese bread', 1200, 1000, 42],
  ['Pan de coco', 1000, 850, 16], ['Kababayan', 800, 650, 16],
];
const PEOPLE = [['Aling Nena', 50000], ['Mang Tonyo', 30000], ['Joy, tindahan', 100000]];

const PANTRY = [
  ['Bread flour', 'Flour and sugar', 'kg', 5200, 38000], ['White sugar', 'Flour and sugar', 'kg', 7800, 12500],
  ['Salt', 'Flour and sugar', 'kg', 2500, 3000], ['Eggs', 'Eggs and dairy', 'tray', 24000, 4000],
  ['Evaporated milk', 'Eggs and dairy', 'can', 3600, 18000], ['Cheese', 'Eggs and dairy', 'kg', 32000, 2500],
  ['Margarine', 'Butter and oil', 'kg', 14500, 6000], ['Cooking oil', 'Butter and oil', 'L', 9500, 4500],
  ['Instant yeast', 'Yeast and flavoring', 'pack', 18500, 3000], ['Desiccated coconut', 'Fillings', 'kg', 16000, 1500],
  ['Paper bags', 'Packaging', 'pack', 5500, 7000],
];

// A small seeded generator: random-looking, but the same data every time.
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function sampleEvents(now = new Date(), days = 21) {
  const random = seeded(7);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const events = [];
  let n = 0;
  const add = (at, event) => {
    const full = { id: `sample-${n++}`, at: at.toISOString(), ...event };
    if (at <= now && validate(events, full) === null) events.push(full);
  };
  const time = (ago, hour, minute = 0) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, hour, minute);

  const start = time(days, 3);
  BREADS.forEach(([name, price, wholesale], i) =>
    add(start, { type: 'product', productId: `bread-${i}`, name, price, wholesale }));
  PEOPLE.forEach(([name, limit], i) =>
    add(start, { type: 'customer', customerId: `person-${i}`, name, limit }));
  PANTRY.forEach(([name, group, unit, price, opening], i) =>
    add(start, { type: 'ingredient', ingredientId: `item-${i}`, name, group, unit, price, opening }));

  for (let ago = days - 1; ago >= 0; ago--) {
    BREADS.forEach(([, , , batch], i) => {
      const left = fold(events).products.get(`bread-${i}`).stock;
      if (left > 0) add(time(ago, 3), { type: 'spoiled', productId: `bread-${i}`, qty: left });
      add(time(ago, 4), { type: 'baked', productId: `bread-${i}`, qty: batch });
    });
    const sales = 40 + Math.floor(random() * 14);
    for (let s = 0; s < sales; s++) {
      const at = time(ago, 5 + Math.floor((s / sales) * 13), Math.floor(random() * 60));
      const breads = new Set([pick([0, 0, 1, 2, 5]), Math.floor(random() * BREADS.length)]);
      const tier = random() < 0.15 ? 'wholesale' : 'retail';
      const lines = [...breads].map((i) => {
        const [name, retail, wholesale] = BREADS[i];
        const price = tier === 'wholesale' ? wholesale : retail;
        return { productId: `bread-${i}`, name, price, qty: (i === 0 ? 5 : 1) + Math.floor(random() * 3) };
      });
      const total = lines.reduce((t, l) => t + l.price * l.qty, 0);
      const roll = random();
      if (roll < 0.62) add(at, { type: 'sale', lines, tier, method: 'cash', received: Math.ceil(total / 2000) * 2000 });
      else if (roll < 0.88) add(at, { type: 'sale', lines, tier, method: 'gcash', ref: '' });
      else add(at, { type: 'sale', lines, tier, method: 'utang', customerId: `person-${Math.floor(random() * 3)}`, utangOn: dayOf(at) });
    }
    if (ago % 5 === 2) {
      for (const c of fold(events).customers.values()) {
        const amount = Math.floor(c.balance / 200) * 100;
        add(time(ago, 18, 30), { type: 'payment', customerId: c.id, amount, method: pick(['cash', 'gcash']) });
      }
    }
    if (ago % 7 === 1) add(time(ago, 14), { type: 'bought', ingredientId: 'item-0', qty: 25000, price: 5200, method: 'cash' });
    if (ago % 7 === 1) {
      add(time(ago, 14, 5), { type: 'bought', ingredientId: 'item-1', qty: 12000, price: 7800, method: 'cash' });
      add(time(ago, 14, 10), { type: 'bought', ingredientId: 'item-3', qty: 6000, price: 24000, method: 'gcash' });
      add(time(ago, 14, 15), { type: 'bought', ingredientId: 'item-6', qty: 8000, price: 14500, method: 'cash' });
    }
    if (ago % 7 === 0) {
      add(time(ago, 3, 40), { type: 'used', ingredientId: 'item-1', qty: 11000 });
      add(time(ago, 3, 45), { type: 'used', ingredientId: 'item-3', qty: 5500 });
      add(time(ago, 3, 50), { type: 'used', ingredientId: 'item-6', qty: 7500 });
    }
    if (ago % 2 === 0) add(time(ago, 3, 30), { type: 'used', ingredientId: 'item-0', qty: 8500 });
    if (ago % 7 === 3) add(time(ago, 19), { type: 'expense', amount: 85000, method: 'cash', note: 'LPG refill' });
    if (ago % 7 === 5) add(time(ago, 19), { type: 'gcashSent', amount: 60000, note: 'Flour supplier' });
  }
  return events;
}
