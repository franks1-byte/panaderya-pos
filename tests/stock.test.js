import test from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, isDay } from '../src/dates.js';
import { fold, owedSince, validate } from '../src/ledger.js';
import { costOf, formatQty, parseQty } from '../src/quantity.js';
import { periodOf, summarize } from '../src/reports.js';
import { baked, buttercup, make, nena, payment, utang, voidOf } from './helpers.js';

const flour = (more = {}) => make('ingredient', {
  ingredientId: 'f', name: 'Flour', group: 'Flour and sugar', unit: 'kg', price: 5000, opening: 2500, ...more,
});
const bought = (qty, price = 5200) => make('bought', { ingredientId: 'f', qty, price, method: 'gcash' });
const used = (qty) => make('used', { ingredientId: 'f', qty });
const item = (events) => fold(events).ingredients.get('f');

test('reads and shows part amounts', () => {
  assert.equal(parseQty('2.5'), 2500);
  assert.equal(parseQty('1.2345'), null);
  assert.equal(parseQty('-1'), null);
  assert.equal(formatQty(2500), '2.5');
  assert.equal(costOf(2500, 5200), 13000);
});

test('ingredients go up when bought, down when used, at the newest price', () => {
  assert.deepEqual([item([flour(), bought(10000), used(500)]).stock, item([flour(), bought(1000)]).price], [12000, 5200]);
});

test('editing an ingredient keeps its stock', () => {
  assert.equal(item([flour(), flour({ name: 'Bread flour', opening: undefined })]).stock, 2500);
});

test('cannot use more than is left, or void a purchase already used', () => {
  assert.match(validate([flour()], used(2501)), /more than you have/);
  const buy = bought(1000);
  assert.match(validate([flour(), buy, used(3000)], voidOf(buy)), /already used/);
});

test('buying ingredients is GCash out and lowers profit', () => {
  const events = [flour(), bought(1000)];
  const r = summarize(events, new Set(), periodOf('day', new Date(2026, 11, 22)));
  assert.deepEqual([r.ingredients, r.gcashOut, r.profit], [5200, 5200, -5200]);
});

test('a new bread can start with pieces ready', () => {
  const bread = make('product', { productId: 'b', name: 'Monay', price: 800, wholesale: 650, opening: 12 });
  assert.equal(validate([], bread), null);
  assert.equal(fold([bread]).products.get('b').stock, 12);
});

const old = (amount, utangOn) => make('utang', { customerId: 'n', amount, note: '', utangOn });

test('utang keeps its date and cannot be in the future', () => {
  assert.equal(validate([nena()], old(500, '2026-12-01')), null);
  assert.match(validate([nena()], old(500, '2026-12-23')), /future/);
  assert.match(validate([nena()], old(500, '')), /date/);
  assert.equal(isDay('2026-02-30'), false);
  assert.equal(dayOf(new Date(2026, 0, 5)), '2026-01-05');
});

test('payments settle the oldest utang first', () => {
  const events = [nena(), old(1000, '2026-12-10'), old(500, '2026-12-01')];
  const since = (more) => owedSince([...events, ...more], new Set(), 'n');
  assert.equal(since([]), '2026-12-01');
  assert.equal(since([payment(400)]), '2026-12-01');
  assert.equal(since([payment(500)]), '2026-12-10');
  assert.equal(since([payment(1500)]), null);
});

test('records saved before dates were added use the day of the sale', () => {
  assert.equal(owedSince([buttercup(), nena(), baked(5), utang(1)], new Set(), 'n'), '2026-12-22');
});
