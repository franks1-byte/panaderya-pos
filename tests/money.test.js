import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPeso, parsePeso, toInput } from '../src/money.js';

test('reads amounts the way people type them', () => {
  assert.equal(parsePeso('12'), 1200);
  assert.equal(parsePeso('12.5'), 1250);
  assert.equal(parsePeso('₱1,250.05'), 125005);
  assert.equal(parsePeso('0'), 0);
});

test('refuses text that is not an amount', () => {
  for (const bad of ['', 'abc', '-5', '1.234', '1.2.3', '1e5']) assert.equal(parsePeso(bad), null, bad);
});

test('ten sales of 10 centavos are exactly one peso', () => {
  const total = Array(10).fill(parsePeso('0.10')).reduce((a, b) => a + b);
  assert.equal(formatPeso(total), '₱1.00');
});

test('formats amounts', () => {
  assert.equal(formatPeso(125005), '₱1,250.05');
  assert.equal(formatPeso(-500), '-₱5.00');
  assert.equal(parsePeso(toInput(125005)), 125005);
});
