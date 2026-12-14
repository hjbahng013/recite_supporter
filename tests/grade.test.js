import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeTyping, sameText } from '../app/js/grade.js';

const A = '하나님의 뜻으로, 말미암아';

test('본문과 똑같이 입력하면 정답이다', () => {
  assert.equal(gradeTyping('하나님의 뜻으로, 말미암아', A).verdict, 'correct');
});

test('문장부호가 달라도 정답이다', () => {
  assert.equal(gradeTyping('하나님의 뜻으로 말미암아.', A).verdict, 'correct');
});

test('띄어쓰기만 다르면 spacing이다', () => {
  assert.equal(gradeTyping('하나님의뜻으로 말미암아', A).verdict, 'spacing');
  assert.equal(gradeTyping('하나님의 뜻 으로 말미암아', A).verdict, 'spacing');
});

test('줄바꿈과 겹친 공백은 띄어쓰기 한 번으로 본다', () => {
  assert.equal(gradeTyping('하나님의\n뜻으로  말미암아 ', A).verdict, 'correct');
});

test('자모가 분리된 한글 입력도 정답이다', () => {
  assert.equal(gradeTyping('하나님의 뜻으로 말미암아', A).verdict, 'correct');
});

test('글자가 다르면 오답이고 틀린 어절을 표시한다', () => {
  const w = gradeTyping('하나님의 뜻대로 말미암아', A);
  assert.equal(w.verdict, 'wrong');
  assert.deepEqual(w.words, [
    { text: '하나님의', ok: true },
    { text: '뜻으로,', ok: false },
    { text: '말미암아', ok: true },
  ]);
});

test('빠뜨린 어절을 표시한다', () => {
  const w = gradeTyping('하나님의 말미암아', A);
  assert.equal(w.verdict, 'wrong');
  assert.deepEqual(w.words.map((x) => x.ok), [true, false, true]);
});

test('빈 입력은 오답이고 모든 어절이 틀린 것으로 나온다', () => {
  const w = gradeTyping('', A);
  assert.equal(w.verdict, 'wrong');
  assert.deepEqual(w.words.map((x) => x.ok), [false, false, false]);
});

test('글자를 더 입력하면 오답이다', () => {
  assert.equal(gradeTyping('하나님의 뜻으로 말미암아 아멘', A).verdict, 'wrong');
});

test('정답이면 모든 어절이 ok다', () => {
  assert.deepEqual(gradeTyping(A, A).words.map((x) => x.ok), [true, true, true]);
});

test('sameText는 띄어쓰기와 문장부호를 빼고 비교한다', () => {
  assert.equal(sameText('그리스도 안에서', '그리스도 안에서,'), true);
  assert.equal(sameText('그리스도', '안에서'), false);
});

test('sameText는 빈 글자를 같다고 보지 않는다', () => {
  assert.equal(sameText('', ''), false);
  assert.equal(sameText(',', '.'), false);
});

test('글자를 더 쓰면 내가 쓴 글에서 남는 어절을 표시한다', () => {
  const g = gradeTyping('우리를 기업의', '우리 기업의');
  assert.equal(g.verdict, 'wrong');
  assert.deepEqual(g.typed, [
    { text: '우리를', ok: false },
    { text: '기업의', ok: true },
  ]);
});

test('오답이면 본문이나 내가 쓴 글 중 한 곳에는 반드시 표시가 있다', () => {
  const cases = [
    ['우리를 기업의', '우리 기업의'],
    ['우리 기업의 아멘', '우리 기업의'],
    ['우리', '우리 기업의'],
    ['기업의 우리', '우리 기업의'],
    ['', '우리 기업의'],
  ];
  for (const [input, answer] of cases) {
    const g = gradeTyping(input, answer);
    assert.equal(g.verdict, 'wrong', input);
    assert.ok([...g.words, ...g.typed].some((w) => !w.ok), `표시 없음: "${input}"`);
  }
});

test('정답이면 내가 쓴 글의 모든 어절이 ok다', () => {
  assert.deepEqual(gradeTyping('하나님의 뜻으로 말미암아.', A).typed.map((x) => x.ok), [true, true, true]);
});
