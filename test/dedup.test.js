import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeDedup } from '../src/dedup.js';

function tmpFile() {
  return path.join(os.tmpdir(), `dedup-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
}

test('markSeen -> seenRecently true within TTL', () => {
  const file = tmpFile();
  const d = makeDedup({ file, ttlSeconds: 60 });
  d.markSeen('mint-a');
  assert.equal(d.seenRecently('mint-a'), true);
  fs.unlinkSync(file);
});

test('unknown mint -> seenRecently false', () => {
  const d = makeDedup({ file: tmpFile(), ttlSeconds: 60 });
  assert.equal(d.seenRecently('nope'), false);
});

test('persists across instances via file', () => {
  const file = tmpFile();
  const a = makeDedup({ file, ttlSeconds: 60 });
  a.markSeen('mint-x');
  const b = makeDedup({ file, ttlSeconds: 60 });
  assert.equal(b.seenRecently('mint-x'), true);
  fs.unlinkSync(file);
});

test('gc removes entries older than cutoff', () => {
  const file = tmpFile();
  const d = makeDedup({ file, ttlSeconds: 1 });
  fs.writeFileSync(file, JSON.stringify({ old: 1, fresh: Math.floor(Date.now() / 1000) }));
  const d2 = makeDedup({ file, ttlSeconds: 1 });
  d2.gc();
  assert.equal(d2.seenRecently('old'), false);
  assert.equal(d2.seenRecently('fresh'), true);
  fs.unlinkSync(file);
  void d;
});

test('corrupt file is renamed to .bak and starts fresh', () => {
  const file = tmpFile();
  fs.writeFileSync(file, '{not valid json');
  const d = makeDedup({ file, ttlSeconds: 60 });
  assert.equal(d.size(), 0);
  assert.equal(fs.existsSync(`${file}.bak`), true);
  fs.unlinkSync(`${file}.bak`);
});
