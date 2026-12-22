import test from 'node:test';
import assert from 'node:assert/strict';
import { fold } from '../src/ledger.js';
import { dailySales, periodOf, shiftPeriod, summarize } from '../src/reports.js';
import { baked, buttercup, make, nena, payment, sale, utang, voidOf } from './helpers.js';

const report = (events, kind, date) =>
  summarize(events, fold(events).voided, periodOf(kind, date));
const tuesday = new Date(2026, 11, 22, 9);

test('weeks start on Monday, also when the day is a Sunday', () => {
  const sunday = periodOf('week', new Date(2026, 11, 27));
  assert.equal(sunday.start.getDate(), 21);
  assert.equal(sunday.end.getDate(), 28);
});

test('stepping back from March 31 lands in February', () => {
  assert.equal(shiftPeriod('month', new Date(2026, 2, 31), -1).getMonth(), 1);
});

test('a sale at midnight belongs to the new day', () => {
  const events = [buttercup(), baked(9, new Date(2026, 11, 21)), sale(1, {}, new Date(2026, 11, 22, 0, 0))];
  assert.equal(report(events, 'day', new Date(2026, 11, 21)).sales, 0);
  assert.equal(report(events, 'day', tuesday).sales, 1200);
});

test('profit is sales minus ingredients and expenses', () => {
  const events = [buttercup(), baked(20), sale(10),
    make('ingredient', { ingredientId: 'f', name: 'Flour', group: 'Other', unit: 'kg', price: 5000 }),
    make('bought', { ingredientId: 'f', qty: 1500, price: 5000, method: 'cash' }),
    make('spoiled', { productId: 'b', qty: 2 }),
    make('expense', { amount: 1000, method: 'cash', note: '' })];
  const r = report(events, 'day', tuesday);
  assert.equal(r.profit, 12000 - 7500 - 1000);
  assert.equal(r.spoiled, 2);
});

test('wholesale sales are counted at the price that was charged', () => {
  const wholesale = sale(10, { tier: 'wholesale', received: 10000 });
  wholesale.lines[0].price = 1000;
  const r = report([buttercup(), baked(20), wholesale, sale(1)], 'day', tuesday);
  assert.deepEqual([r.sales, r.wholesale], [11200, 10000]);
});

test('paying utang is money in but not a second sale', () => {
  const events = [buttercup(), nena(), baked(20), utang(5), payment(6000, 'gcash')];
  const r = report(events, 'day', tuesday);
  assert.equal(r.sales, 6000);
  assert.equal(r.gcashIn, 6000);
  assert.equal(r.cashIn, 0);
});

test('sending GCash is not an expense, but paying a bill with it is both', () => {
  const r = report([make('gcashSent', { amount: 5000, note: '' }),
    make('expense', { amount: 2000, method: 'gcash', note: '' })], 'day', tuesday);
  assert.equal(r.gcashOut, 7000);
  assert.equal(r.expenses, 2000);
});

test('a price change does not rewrite old reports', () => {
  const before = [buttercup(), baked(20), sale(10)];
  const after = [...before, make('product', { productId: 'b', name: 'Buttercup', price: 9900, wholesale: 9000 })];
  assert.deepEqual(report(after, 'day', tuesday), report(before, 'day', tuesday));
});

test('voided sales are left out, and the chart adds up to the total', () => {
  const wrong = sale(3);
  const events = [buttercup(), baked(20), sale(2), wrong, voidOf(wrong)];
  const days = dailySales(events, fold(events).voided, periodOf('month', tuesday));
  assert.equal(days.length, 31);
  assert.equal(days[21].sales, 2400);
  assert.equal(days.reduce((s, d) => s + d.sales, 0), report(events, 'month', tuesday).sales);
});
