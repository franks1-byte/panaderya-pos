import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, validate } from '../src/ledger.js';
import { readQrPh } from '../src/qrph.js';
import { make } from './helpers.js';

const CODE = '00020101021127280012com.p2pqrpay0108SAMPLE015204601653036085802PH5909JUAN D C.6006Manila6304';
const crc = (t) => {
  let c = 0xffff;
  for (const b of Buffer.from(t)) { c ^= b << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
};
const VALID = CODE + crc(CODE);

test('the checksum matches the published standard', () => {
  assert.equal(crc('123456789'), '29B1');
});

test('reads the name in a payment code', () => {
  assert.deepEqual(readQrPh(VALID), { name: 'JUAN D C.' });
});

test('refuses links, changed codes and cut-off codes', () => {
  assert.equal(readQrPh('https://example.com'), null);
  assert.equal(readQrPh(VALID.replace('JUAN', 'JUAM')), null);
  assert.equal(readQrPh(VALID.slice(0, -10)), null);
});

test('the shop uses the newest GCash code, and it can be removed', () => {
  const set = make('gcashQr', { text: VALID });
  assert.equal(validate([], set), null);
  assert.equal(fold([set]).gcashQr, VALID);
  assert.equal(fold([set, make('gcashQr', { text: '' })]).gcashQr, '');
  assert.match(validate([], make('gcashQr', { text: 'hello' })), /not a GCash/);
});
