import test from 'node:test';
import assert from 'node:assert/strict';
import { fold } from '../src/ledger.js';
import { makeBackup, readBackup } from '../src/backup.js';
import { sampleEvents } from '../src/sample.js';
import { baked, buttercup, sale } from './helpers.js';

test('a backup restores the same shop', () => {
  const events = sampleEvents(new Date(2026, 11, 22, 20));
  assert.deepEqual(fold(readBackup(makeBackup(events))), fold(events));
});

test('refuses files that are not backups', () => {
  assert.throws(() => readBackup('hello'), /not a Panaderya backup/);
  assert.throws(() => readBackup('{"events":[]}'), /not a Panaderya backup/);
  assert.throws(() => readBackup('null'), /not a Panaderya backup/);
});

test('refuses a backup whose numbers do not add up', () => {
  assert.throws(() => readBackup(makeBackup([buttercup(), baked(1), sale(5)])), /does not add up/);
});

test('refuses a sale of a bread that does not exist', () => {
  assert.throws(() => readBackup(makeBackup([sale(1)])), /damaged/);
});

test('sample data is valid at any hour of the day', () => {
  for (const hour of [0, 6, 12, 23]) {
    const { products, customers } = fold(sampleEvents(new Date(2026, 11, 22, hour)));
    assert.equal(products.size, 8);
    assert.ok([...products.values()].every((p) => p.stock >= 0));
    assert.ok([...customers.values()].every((c) => c.balance >= 0 && c.balance <= c.limit));
  }
});
