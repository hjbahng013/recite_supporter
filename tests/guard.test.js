import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTapGuard } from '../app/js/guard.js';

test('막지 않은 동안에는 누를 수 있다', () => {
  const guard = createTapGuard(() => 1000);
  assert.equal(guard.blocked(), false);
});

test('block(ms) 뒤 그 시간 동안만 막는다', () => {
  let now = 1000;
  const guard = createTapGuard(() => now);
  guard.block(300);
  assert.equal(guard.blocked(), true);
  now = 1299;
  assert.equal(guard.blocked(), true);
  now = 1300;
  assert.equal(guard.blocked(), false);
});

test('짧은 block이 더 긴 block을 줄이지 않는다', () => {
  let now = 1000;
  const guard = createTapGuard(() => now);
  guard.block(500);
  guard.block(100);
  now = 1400;
  assert.equal(guard.blocked(), true);
});
