import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFilter } from '../src/filter.js';

const f = makeFilter({ kolMin: 2, smartMoneyMin: 2, fiveMinChangeMin: 0.05 });

const base = {
  mint: 'abc', symbol: 'X', name: '',
  kolCount: 2, smartMoneyCount: 2, priceChange5m: 0.06,
};

test('matches when all thresholds met', () => {
  assert.equal(f(base), true);
});

test('rejects when KOL below min', () => {
  assert.equal(f({ ...base, kolCount: 1 }), false);
});

test('rejects when smart money below min', () => {
  assert.equal(f({ ...base, smartMoneyCount: 1 }), false);
});

test('rejects when 5m change below min', () => {
  assert.equal(f({ ...base, priceChange5m: 0.04 }), false);
});

test('rejects missing mint', () => {
  assert.equal(f({ ...base, mint: undefined }), false);
});

test('treats missing fields as 0 and rejects without crashing', () => {
  assert.equal(f({ mint: 'x' }), false);
});

test('accepts exactly at threshold', () => {
  assert.equal(f({ ...base, priceChange5m: 0.05 }), true);
});
