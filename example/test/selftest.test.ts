import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SELFTEST_READ, SELFTEST_WRITE, selfTestRun } from '../src/selftest-result.ts';

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const plugin = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === '@healthspec/expo')[1];

test('the self-test asks for exactly the types app.json declares', () => {
  assert.deepEqual([...SELFTEST_READ].sort(), [...plugin.read].sort());
  assert.deepEqual([...SELFTEST_WRITE].sort(), [...plugin.write].sort());
});

test('selftest URLs carry a run id', () => {
  assert.equal(selfTestRun(`${app.expo.scheme}://selftest?run=42`), '42');
  assert.equal(selfTestRun(`${app.expo.scheme}://selftest`), 'manual');
  assert.equal(selfTestRun(`${app.expo.scheme}://elsewhere`), null);
  assert.equal(selfTestRun(null), null);
});
