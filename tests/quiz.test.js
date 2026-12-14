import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shuffle, pickBlanks, buildChoices, replaceChoice, shuffleBoxes } from '../app/js/quiz.js';
import { normalize } from '../app/js/text.js';

// 시드가 있는 난수 (mulberry32). 테스트를 되풀이할 수 있게 한다.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);

test('shuffle은 원래 배열을 바꾸지 않고 같은 원소를 돌려준다', () => {
  const items = ['가', '나', '다', '라', '마'];
  const out = shuffle(items, seeded(1));
  assert.deepEqual(items, ['가', '나', '다', '라', '마']);
  assert.deepEqual([...out].sort(), [...items].sort());
});

test('pickBlanks의 개수는 조각 수의 약 3분의 1이고 1개 이상 3개 이하다', () => {
  for (const [n, k] of [[1, 1], [2, 1], [4, 1], [5, 2], [7, 2], [8, 3], [12, 3], [14, 3]]) {
    assert.equal(pickBlanks(n, seeded(n)).length, k, `조각 ${n}개`);
  }
});

test('pickBlanks의 위치는 오름차순이고 겹치지 않고 범위 안이다', () => {
  for (const seed of SEEDS) {
    const picks = pickBlanks(12, seeded(seed));
    assert.deepEqual(picks, [...new Set(picks)].sort((a, b) => a - b));
    assert.ok(picks.every((p) => Number.isInteger(p) && p >= 0 && p < 12));
  }
});

test('pickBlanks는 매번 같은 위치만 뽑지 않는다', () => {
  const seen = new Set(SEEDS.map((s) => pickBlanks(12, seeded(s)).join(',')));
  assert.ok(seen.size > 5);
});

const POOL = ['그리스도 안에서', '그리스도 안에서,', '그리스도안에서', '찬송하리로다', '찬송하리로다.', '하나님', '우리', '택하사'];

test('buildChoices는 글자가 서로 다른 보기 4개를 낸다', () => {
  for (const seed of SEEDS) {
    const c = buildChoices('그리스도 안에서', POOL, seeded(seed));
    assert.equal(c.length, 4);
    assert.equal(new Set(c.map(normalize)).size, 4);
  }
});

test('buildChoices는 정답과 글자가 같은 조각을 틀린 보기로 쓰지 않는다', () => {
  for (const seed of SEEDS) {
    const c = buildChoices('그리스도 안에서', POOL, seeded(seed));
    assert.equal(c.filter((x) => normalize(x) === '그리스도안에서').length, 1);
    assert.ok(c.includes('그리스도 안에서'), '정답은 본문 글자 그대로 들어간다');
  }
});

test('buildChoices는 정답 위치를 섞는다', () => {
  const positions = new Set(SEEDS.map((s) => buildChoices('하나님', POOL, seeded(s)).indexOf('하나님')));
  assert.equal(positions.size, 4);
});

test('buildChoices는 서로 다른 조각이 4개 미만이면 있는 만큼만 낸다', () => {
  assert.equal(buildChoices('가', ['가', '가,', '나'], seeded(1)).length, 2);
  assert.deepEqual(buildChoices('가', ['가'], seeded(1)), ['가']);
  assert.deepEqual(buildChoices('가', [], seeded(1)), ['가']);
});

test('shuffleBoxes는 같은 조각을 다른 순서로 돌려준다', () => {
  const line = ['가', '나', '다', '라'];
  for (const seed of SEEDS) {
    const s = shuffleBoxes(line, seeded(seed));
    assert.deepEqual([...s].sort(), [...line].sort());
    assert.notDeepEqual(s, line);
  }
});

test('shuffleBoxes는 조각이 하나이거나 모두 같은 글자여도 끝난다', () => {
  assert.deepEqual(shuffleBoxes(['가'], seeded(1)), ['가']);
  assert.equal(shuffleBoxes(['가', '가,'], seeded(1)).length, 2);
  assert.equal(shuffleBoxes(['가', '가', '가'], () => 0).length, 3);
});

// ----- 오답 뒤 보기 바꾸기: 정답이 드러나면 안 된다 -----
const OLD = ['하나님', '택하사', '우리', '찬송하리로다'];   // 정답은 '우리', 방금 고른 오답은 '택하사'
const BIG_POOL = [...POOL, '창세 전에', '거룩하고', '흠이 없게', '예정하사', '기쁘신', '은혜의', '영광을', '속량'];

test('replaceChoice는 방금 고른 오답만 새 보기로 바꾼다', () => {
  for (const seed of SEEDS) {
    const next = replaceChoice(OLD, '택하사', '우리', BIG_POOL, seeded(seed));
    assert.equal(next.length, 4);
    assert.ok(!next.includes('택하사'), '고른 오답은 빠진다');
    assert.ok(next.includes('우리'), '정답은 남는다');
    assert.ok(next.includes('하나님') && next.includes('찬송하리로다'), '고르지 않은 보기도 남는다');
    assert.equal(next.filter((c) => !OLD.includes(c)).length, 1, '새 보기는 하나다');
  }
});

test('replaceChoice 뒤에 남는 보기가 정답 하나뿐인 경우는 없다', () => {
  for (const seed of SEEDS) {
    const next = replaceChoice(OLD, '택하사', '우리', BIG_POOL, seeded(seed));
    assert.ok(next.filter((c) => OLD.includes(c)).length >= 3);
  }
});

test('replaceChoice의 보기는 글자가 서로 다르고 고른 오답과도 다르다', () => {
  const pool = ['택하사,', '우리,', '하나님.', '찬송하리로다', '새 보기'];
  for (const seed of SEEDS) {
    const next = replaceChoice(OLD, '택하사', '우리', pool, seeded(seed));
    assert.equal(new Set(next.map(normalize)).size, next.length);
    assert.ok(next.includes('새 보기'));
  }
});

test('replaceChoice는 순서를 섞는다', () => {
  const answerSpots = new Set();
  const orders = new Set();
  for (const seed of SEEDS) {
    const next = replaceChoice(OLD, '택하사', '우리', BIG_POOL, seeded(seed));
    answerSpots.add(next.indexOf('우리'));
    orders.add(next.map((c) => (OLD.includes(c) ? c : '새')).join('|'));
  }
  assert.equal(answerSpots.size, 4, '정답이 네 자리에 모두 나온다');
  assert.ok(orders.size > 10, '순서가 여러 가지로 나온다');
});

test('replaceChoice는 새로 넣을 조각이 없으면 보기를 그대로 두고 순서만 섞는다', () => {
  const next = replaceChoice(OLD, '택하사', '우리', OLD, seeded(3));
  assert.deepEqual([...next].sort(), [...OLD].sort());
});
