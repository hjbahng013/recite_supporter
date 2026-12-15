import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNav } from '../app/js/nav.js';

// 브라우저의 방문 기록을 흉내 낸다. go()는 실제처럼 나중에(deliver) 신호를 준다.
function fakeHistory(initialState = null) {
  const entries = [{ state: initialState }];
  let index = 0;
  const queued = [];
  const calls = [];
  return {
    calls,
    get length() { return entries.length; },
    get index() { return index; },
    get state() { return entries[index].state; },
    pushState(state) {
      calls.push(['push', state]);
      entries.splice(index + 1);
      entries.push({ state });
      index += 1;
    },
    go(delta) {
      calls.push(['go', delta]);
      queued.push(delta);
    },
    // 앱이 부른 go()를 실제로 옮기고 popstate를 전한다.
    deliver(nav) {
      while (queued.length) {
        index = Math.max(0, Math.min(entries.length - 1, index + queued.shift()));
        nav.handlePop(entries[index].state);
      }
    },
    // 사용자가 뒤로가기(또는 앞으로가기)를 누른다.
    user(nav, delta = -1) {
      index = Math.max(0, Math.min(entries.length - 1, index + delta));
      nav.handlePop(entries[index].state);
    },
  };
}

function counter() {
  const fn = () => { fn.count += 1; };
  fn.count = 0;
  return fn;
}

test('홈이 아닌 화면으로 가면 방문 기록을 하나 쌓는다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  nav.setScreen(counter());
  assert.equal(history.index, 1);
  assert.equal(nav.depth(), 1);
});

test('화면에서 뒤로가기를 누르면 그 화면의 처리를 한 번 부른다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const back = counter();
  nav.setScreen(back);
  history.user(nav);
  assert.equal(back.count, 1);
  assert.equal(nav.depth(), 0);
  assert.equal(history.index, 0);
});

test('화면에서 다른 화면으로 가면 기록을 더 쌓지 않고 처리만 바꾼다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const first = counter();
  const second = counter();
  nav.setScreen(first);
  nav.setScreen(second);
  assert.equal(history.index, 1);
  history.user(nav);
  assert.equal(first.count, 0);
  assert.equal(second.count, 1);
});

test('버튼으로 홈에 가면 쌓은 기록을 되돌리고, 그때 오는 신호에는 아무것도 하지 않는다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const back = counter();
  nav.setScreen(back);
  nav.setScreen(null);
  assert.equal(nav.depth(), 0);
  history.deliver(nav);
  assert.equal(history.index, 0);
  assert.equal(back.count, 0);
});

test('뒤로가기 처리 안에서 홈으로 가도 기록을 또 되돌리지 않는다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  nav.setScreen(() => nav.setScreen(null));
  history.user(nav);
  assert.deepEqual(history.calls.filter(([name]) => name === 'go'), []);
  assert.equal(history.index, 0);
});

test('확인 창을 열면 기록을 하나 쌓고, 뒤로가기는 창만 닫는다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const back = counter();
  const onClose = counter();
  nav.setScreen(back);
  nav.open(onClose);
  assert.equal(history.index, 2);
  history.user(nav);
  assert.equal(onClose.count, 1);
  assert.equal(back.count, 0);
  assert.equal(nav.depth(), 1);
});

test('버튼으로 창을 닫으면 닫기 처리를 한 번 부르고 기록을 되돌린다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const back = counter();
  const onClose = counter();
  nav.setScreen(back);
  const close = nav.open(onClose);
  close();
  close();
  history.deliver(nav);
  assert.equal(onClose.count, 1);
  assert.equal(back.count, 0);
  assert.equal(history.index, 1);
  assert.equal(nav.depth(), 1);
});

test('뒤로가기로 이미 닫힌 창의 닫기를 다시 불러도 아무 일도 없다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const onClose = counter();
  nav.setScreen(counter());
  const close = nav.open(onClose);
  history.user(nav);
  close();
  assert.equal(onClose.count, 1);
  assert.deepEqual(history.calls.filter(([name]) => name === 'go'), []);
});

test('홈의 확인 창에서 다른 화면으로 가면 기록 수는 그대로고 창 닫기는 부르지 않는다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const onClose = counter();
  const back = counter();
  nav.open(onClose);
  nav.setScreen(back);
  history.deliver(nav);
  assert.equal(history.index, 1);
  assert.equal(onClose.count, 0);
  history.user(nav);
  assert.equal(back.count, 1);
  assert.equal(history.index, 0);
});

test('화면 위의 확인 창에서 다른 화면으로 가면 창의 기록만 되돌린다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const first = counter();
  const onClose = counter();
  const second = counter();
  nav.setScreen(first);
  nav.open(onClose);
  nav.setScreen(second);
  history.deliver(nav);
  assert.equal(history.index, 1);
  assert.equal(nav.depth(), 1);
  assert.equal(onClose.count, 0);
  history.user(nav);
  assert.equal(first.count, 0);
  assert.equal(second.count, 1);
});

test('두 단계를 한 번에 돌아가면 창을 닫고 화면 처리도 부른다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const order = [];
  nav.setScreen(() => order.push('screen'));
  nav.open(() => order.push('dialog'));
  history.user(nav, -2);
  assert.deepEqual(order, ['dialog', 'screen']);
  assert.equal(nav.depth(), 0);
});

test('이미 닫은 기록으로 앞으로 가면 제자리로 돌려보낸다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  const back = counter();
  nav.setScreen(back);
  history.user(nav); // 홈으로
  history.user(nav, +1); // 앞으로가기
  history.deliver(nav);
  assert.equal(history.index, 0);
  assert.equal(nav.depth(), 0);
  assert.equal(back.count, 1);
});

test('안쪽 기록에서 앱이 다시 시작되면 맨 처음 기록으로 돌아간다', () => {
  const history = fakeHistory();
  const old = createNav(history);
  old.setScreen(counter());
  old.open(counter());
  // 새로 고침: 기록은 남고 앱만 새로 시작한다.
  const nav = createNav(history);
  nav.start();
  history.deliver(nav);
  assert.equal(history.index, 0);
  assert.equal(nav.depth(), 0);
});

test('맨 처음 기록에서 시작하면 기록을 건드리지 않는다', () => {
  const history = fakeHistory();
  const nav = createNav(history);
  nav.start();
  assert.deepEqual(history.calls, []);
});

test('다른 곳에서 만든 기록 상태는 깊이 0으로 본다', () => {
  const history = fakeHistory({ other: true });
  const nav = createNav(history);
  nav.start();
  assert.deepEqual(history.calls, []);
  const back = counter();
  nav.setScreen(back);
  history.user(nav);
  assert.equal(back.count, 1);
});
