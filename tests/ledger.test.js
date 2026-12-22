import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, validate } from '../src/ledger.js';
import { baked, buttercup, make, nena, payment, sale, utang, voidOf } from './helpers.js';

const stock = (events) => fold(events).products.get('b').stock;
const balance = (events) => fold(events).customers.get('n').balance;

test('stock goes up when baked, down when sold or spoiled', () => {
  const events = [buttercup(), baked(20), sale(6), make('spoiled', { productId: 'b', qty: 4 })];
  assert.equal(stock(events), 10);
});

test('utang goes up with a sale and down with partial payments', () => {
  const events = [buttercup(), nena(), baked(20), utang(5), payment(2000), payment(1000)];
  assert.equal(balance(events), 3000);
});

test('a cash sale never touches utang', () => {
  assert.equal(balance([buttercup(), nena(), baked(20), sale(5)]), 0);
});

test('voiding a sale returns the stock and the utang', () => {
  const mistake = utang(5);
  const events = [buttercup(), nena(), baked(20), mistake];
  const fix = voidOf(mistake);
  assert.equal(validate(events, fix), null);
  assert.equal(stock([...events, fix]), 20);
  assert.equal(balance([...events, fix]), 0);
});

test('a paid utang cannot be voided until the payment is voided', () => {
  const credit = utang(5);
  const paid = payment(6000);
  const events = [buttercup(), nena(), baked(20), credit, paid];
  assert.match(validate(events, voidOf(credit)), /already paid/);
  assert.equal(validate([...events, voidOf(paid)], voidOf(credit)), null);
});

test('a batch cannot be voided once its bread is sold', () => {
  const batch = baked(10);
  assert.match(validate([buttercup(), batch, sale(3)], voidOf(batch)), /already sold/);
});

test('a record cannot be voided twice', () => {
  const s = sale(1);
  assert.match(validate([buttercup(), baked(5), s, voidOf(s)], voidOf(s)), /already voided/);
});

test('cannot sell more than the stock', () => {
  assert.match(validate([buttercup(), baked(3)], sale(4)), /Only 3 Buttercup left/);
});

test('the same bread on two lines is counted together', () => {
  const twice = sale(2);
  twice.lines.push({ ...twice.lines[0] });
  twice.received = 4800;
  assert.match(validate([buttercup(), baked(3)], twice), /Only 3/);
});

test('utang stops at the limit, and exactly the limit is allowed', () => {
  const events = [buttercup(), nena(6000), baked(20)];
  assert.equal(validate(events, utang(5)), null);
  assert.match(validate(events, utang(6)), /utang limit/);
});

test('cannot take less cash than the total', () => {
  assert.match(validate([buttercup(), baked(5)], sale(2, { received: 2300 })), /less than the total/);
});

test('cannot pay more than is owed', () => {
  assert.match(validate([buttercup(), nena(), baked(5), utang(1)], payment(1300)), /more than/);
});

test('names must be unique, ignoring case', () => {
  const copy = make('product', { productId: 'x', name: ' buttercup ', price: 100, wholesale: 50 });
  assert.match(validate([buttercup()], copy), /already on the list/);
});

test('changing a price keeps the stock', () => {
  const change = make('product', { productId: 'b', name: 'Buttercup', price: 1500, wholesale: 1300 });
  assert.equal(stock([buttercup(), baked(8), change]), 8);
});

test('each bread has its own wholesale price, never above the selling price', () => {
  assert.equal(fold([buttercup()]).products.get('b').wholesale, 1000);
  const high = make('product', { productId: 'x', name: 'Monay', price: 800, wholesale: 900 });
  assert.match(validate([], high), /cannot be higher/);
});

test('breads saved before wholesale existed still have a price to charge', () => {
  const early = (cost) => fold([make('product', { productId: 'b', name: 'Monay', price: 800, cost })]).products.get('b');
  assert.equal(early(650).wholesale, 650);
  assert.equal(early(0).wholesale, 800);
});

test('a price typed for one sale is charged, and a missing one is refused', () => {
  const deal = sale(10, { tier: 'wholesale', received: 8500 });
  deal.lines[0].price = 850;
  assert.equal(validate([buttercup(), baked(10)], deal), null);
  deal.lines[0].price = 0;
  assert.match(validate([buttercup(), baked(10)], deal), /Enter a price for Buttercup/);
});
