import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES, MAX_VERSE_MISTAKES, newRun, addMistake, passVerse, toRecord, isBetter, createStore } from '../app/js/record.js';

const r = (passed, mistakes, timeMs) => ({ passed, total: 23, mistakes, timeMs, date: 'd' });

function fakeStorage() {
  const raw = new Map();
  return {
    raw,
    getItem: (k) => (raw.has(k) ? raw.get(k) : null),
    setItem: (k, v) => raw.set(k, String(v)),
    removeItem: (k) => raw.delete(k),
  };
}

const throwing = {
  getItem() { throw new Error('막힘'); },
  setItem() { throw new Error('막힘'); },
  removeItem() { throw new Error('막힘'); },
};

test('모드는 쉬운 순서로 세 개다', () => {
  assert.deepEqual(MODES, ['blank', 'box', 'typing']);
});

test('새 도전은 0절, 실수 0, 시간 0에서 시작한다', () => {
  assert.deepEqual(newRun('box'), { mode: 'box', index: 0, mistakes: 0, verseMistakes: 0, elapsedMs: 0 });
});

test('toRecord는 통과한 절 수와 전체 절 수를 담는다', () => {
  const run = { mode: 'box', index: 4, mistakes: 2, elapsedMs: 900 };
  assert.deepEqual(toRecord(run, 23, '2026-12-14'), { passed: 4, total: 23, mistakes: 2, timeMs: 900, date: '2026-12-14' });
});

test('기록 비교: 통과한 절이 많은 쪽이 낫다', () => {
  assert.equal(isBetter(r(5, 9, 9), r(4, 0, 0)), true);
  assert.equal(isBetter(r(4, 0, 0), r(5, 9, 9)), false);
});

test('기록 비교: 절이 같으면 실수가 적은 쪽이 낫다', () => {
  assert.equal(isBetter(r(5, 1, 9), r(5, 2, 0)), true);
  assert.equal(isBetter(r(5, 2, 0), r(5, 1, 9)), false);
});

test('기록 비교: 실수도 같으면 시간이 짧은 쪽이 낫다', () => {
  assert.equal(isBetter(r(5, 1, 8), r(5, 1, 9)), true);
  assert.equal(isBetter(r(5, 1, 9), r(5, 1, 9)), false);
});

test('기록 비교: 기존 기록이 없으면 새 기록이 낫다', () => {
  assert.equal(isBetter(r(1, 0, 0), null), true);
});

test('최고기록은 더 나을 때만 바뀐다', () => {
  const store = createStore(fakeStorage());
  assert.equal(store.getBest('blank'), null);
  assert.equal(store.saveBestIfBetter('blank', r(3, 2, 100)), true);
  assert.equal(store.saveBestIfBetter('blank', r(2, 0, 1)), false);
  assert.deepEqual(store.getBest('blank'), r(3, 2, 100));
});

test('통과한 절이 0이면 기록을 저장하지 않는다', () => {
  const store = createStore(fakeStorage());
  assert.equal(store.saveBestIfBetter('blank', r(0, 0, 0)), false);
  assert.equal(store.getBest('blank'), null);
});

test('기록은 모드별로 따로 저장한다', () => {
  const storage = fakeStorage();
  const store = createStore(storage);
  store.saveBestIfBetter('blank', r(3, 2, 100));
  assert.equal(store.getBest('box'), null);
  assert.ok(storage.raw.has('eph1.best.blank'));
});

test('진행 중인 도전을 저장하고 다시 읽는다', () => {
  const storage = fakeStorage();
  const store = createStore(storage);
  store.saveRun({ mode: 'box', index: 4, mistakes: 1, elapsedMs: 5 });
  assert.deepEqual(store.getRun('box', 23), { mode: 'box', index: 4, mistakes: 1, verseMistakes: 0, elapsedMs: 5 });
  assert.ok(storage.raw.has('eph1.run.box'));
  assert.equal(store.getRun('blank', 23), null);
  store.clearRun('box');
  assert.equal(store.getRun('box', 23), null);
});

test('본문이 줄어 절 순번이 범위를 벗어나면 도전을 버린다', () => {
  const store = createStore(fakeStorage());
  store.saveRun({ mode: 'box', index: 4, mistakes: 1, elapsedMs: 5 });
  assert.equal(store.getRun('box', 4), null);
  assert.equal(store.getRun('box', 5).index, 4);
});

test('깨진 값은 없는 것으로 본다', () => {
  const storage = fakeStorage();
  const store = createStore(storage);
  storage.raw.set('eph1.best.typing', '{깨짐');
  storage.raw.set('eph1.run.typing', '"글자"');
  storage.raw.set('eph1.run.box', '{"mode":"box","index":-1,"mistakes":0,"elapsedMs":0}');
  storage.raw.set('eph1.best.box', '{"passed":"셋"}');
  assert.equal(store.getBest('typing'), null);
  assert.equal(store.getRun('typing', 23), null);
  assert.equal(store.getRun('box', 23), null);
  assert.equal(store.getBest('box'), null);
});

test('깨진 최고기록 위에 새 기록을 저장할 수 있다', () => {
  const storage = fakeStorage();
  const store = createStore(storage);
  storage.raw.set('eph1.best.typing', '{깨짐');
  assert.equal(store.saveBestIfBetter('typing', r(1, 0, 0)), true);
  assert.deepEqual(store.getBest('typing'), r(1, 0, 0));
});

test('저장소가 예외를 던져도 밖으로 내보내지 않는다', () => {
  const store = createStore(throwing);
  assert.equal(store.getBest('blank'), null);
  assert.equal(store.getRun('blank', 23), null);
  assert.doesNotThrow(() => store.saveRun(newRun('blank')));
  assert.doesNotThrow(() => store.clearRun('blank'));
  assert.equal(store.saveBestIfBetter('blank', r(1, 0, 0)), false);
});

// ----- 같은 절에서 3번 틀리면 도전 실패 -----
test('한 절에서 틀릴 수 있는 횟수는 3번이다', () => {
  assert.equal(MAX_VERSE_MISTAKES, 3);
});

test('addMistake는 세 번째 실수에서 실패를 알린다', () => {
  const run = newRun('blank');
  assert.equal(addMistake(run), false);
  assert.equal(addMistake(run), false);
  assert.equal(addMistake(run), true);
  assert.equal(run.mistakes, 3);
  assert.equal(run.verseMistakes, 3);
});

test('passVerse는 다음 절로 가고 그 절의 실수만 0으로 되돌린다', () => {
  const run = newRun('blank');
  addMistake(run);
  addMistake(run);
  passVerse(run);
  assert.equal(run.index, 1);
  assert.equal(run.verseMistakes, 0);
  assert.equal(run.mistakes, 2);
  assert.equal(addMistake(run), false, '다른 절의 실수는 합치지 않는다');
});

test('그 절의 실수 횟수는 저장했다가 이어할 때 그대로 돌아온다', () => {
  const store = createStore(fakeStorage());
  const run = newRun('typing');
  addMistake(run);
  addMistake(run);
  store.saveRun(run);
  const back = store.getRun('typing', 23);
  assert.equal(back.verseMistakes, 2);
  assert.equal(addMistake(back), true, '앱을 껐다 켜도 기회가 다시 생기지 않는다');
});

test('예전 형식으로 저장한 도전은 그 절의 실수를 0으로 읽는다', () => {
  const storage = fakeStorage();
  storage.setItem('eph1.run.box', JSON.stringify({ mode: 'box', index: 2, mistakes: 5, elapsedMs: 10 }));
  assert.equal(createStore(storage).getRun('box', 23).verseMistakes, 0);
});

// ----- 본문을 보면 중단된 도전은 모두 포기 처리 -----
test('giveUpAll은 중단된 도전을 모두 끝내고 통과한 절을 기록으로 남긴다', () => {
  const store = createStore(fakeStorage());
  store.saveRun({ mode: 'blank', index: 5, mistakes: 2, verseMistakes: 1, elapsedMs: 700 });
  store.saveRun({ mode: 'typing', index: 0, mistakes: 1, verseMistakes: 1, elapsedMs: 50 });
  const ended = store.giveUpAll(23, '2026-12-14');
  assert.deepEqual(ended.map((e) => e.mode), ['blank', 'typing']);
  assert.equal(store.getRun('blank', 23), null);
  assert.equal(store.getRun('typing', 23), null);
  assert.deepEqual(store.getBest('blank'), { passed: 5, total: 23, mistakes: 2, timeMs: 700, date: '2026-12-14' });
  assert.equal(store.getBest('typing'), null, '통과한 절이 없으면 기록을 남기지 않는다');
});

test('giveUpAll은 더 좋은 최고기록을 덮어쓰지 않는다', () => {
  const store = createStore(fakeStorage());
  store.saveBestIfBetter('box', r(10, 0, 100));
  store.saveRun({ mode: 'box', index: 3, mistakes: 0, verseMistakes: 0, elapsedMs: 10 });
  store.giveUpAll(23, 'd2');
  assert.deepEqual(store.getBest('box'), r(10, 0, 100));
  assert.equal(store.getRun('box', 23), null);
});

test('giveUpAll은 중단된 도전이 없으면 아무것도 하지 않는다', () => {
  const store = createStore(fakeStorage());
  store.saveBestIfBetter('box', r(4, 1, 100));
  assert.deepEqual(store.giveUpAll(23, 'd'), []);
  assert.deepEqual(store.getBest('box'), r(4, 1, 100));
});

test('giveUpAll은 저장소가 고장 나도 예외를 던지지 않는다', () => {
  assert.doesNotThrow(() => createStore(throwing).giveUpAll(23, 'd'));
});

test('범위 이름을 주면 기록과 도전을 다른 칸에 저장한다', () => {
  const storage = fakeStorage();
  const whole = createStore(storage);
  whole.saveBestIfBetter('blank', r(10, 0, 100));
  whole.saveRun({ ...newRun('box'), index: 9 });

  const part = createStore(storage, '17-23');
  assert.equal(part.getBest('blank'), null);
  assert.equal(part.getRun('box', 23), null);

  part.saveBestIfBetter('blank', { passed: 7, total: 7, mistakes: 1, timeMs: 50, date: 'd' });
  part.saveRun({ ...newRun('box'), index: 2 });
  assert.equal(part.getBest('blank').passed, 7);
  assert.equal(part.getRun('box', 7).index, 2);

  // 예전 범위의 기록은 그대로 남아 있다.
  assert.deepEqual(whole.getBest('blank'), r(10, 0, 100));
  assert.equal(whole.getRun('box', 23).index, 9);
});
