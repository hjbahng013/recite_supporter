import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODE_INFO, formatTime, verseLabel, recordLine, localDate, rangeLine } from '../app/js/labels.js';
import { MODES } from '../app/js/record.js';

test('모든 모드에 이름과 설명이 있다', () => {
  for (const mode of MODES) {
    assert.ok(MODE_INFO[mode].name);
    assert.ok(MODE_INFO[mode].hint);
  }
  assert.equal(MODE_INFO.blank.name, '빈칸 채우기');
  assert.equal(MODE_INFO.box.name, '박스 나열하기');
  assert.equal(MODE_INFO.typing.name, '전체 암송');
});

test('formatTime은 초, 분, 시간 단위로 쓴다', () => {
  assert.equal(formatTime(0), '0초');
  assert.equal(formatTime(45_900), '45초');
  assert.equal(formatTime(192_000), '3분 12초');
  assert.equal(formatTime(180_000), '3분');
  assert.equal(formatTime(3_725_000), '1시간 2분');
});

test('verseLabel은 제목에서 책과 장을 읽는다', () => {
  assert.equal(verseLabel('에베소서 1장 (개역개정)', 3), '에베소서 1:3');
  assert.equal(verseLabel('요한복음 15 장', 5), '요한복음 15:5');
});

test('verseLabel은 제목에 장이 없으면 절 번호만 쓴다', () => {
  assert.equal(verseLabel('암송', 3), '3절');
});

test('recordLine은 절, 실수, 시간을 한 줄로 쓴다', () => {
  assert.equal(recordLine({ passed: 12, total: 23, mistakes: 4, timeMs: 192_000 }), '12/23절 · 실수 4 · 3분 12초');
});

test('localDate는 현지 날짜를 YYYY-MM-DD로 쓴다', () => {
  assert.equal(localDate(new Date(2026, 11, 4, 23, 59)), '2026-12-04');
});

test('rangeLine은 절 수와 처음·끝 절 번호를 알려 준다', () => {
  const verses = [17, 18, 19, 20, 21, 22, 23].map((number) => ({ number }));
  assert.equal(rangeLine(verses), '전체 7절 · 17절부터 23절까지 도전합니다');
});

test('rangeLine: 절이 하나면 그 절만 말한다', () => {
  assert.equal(rangeLine([{ number: 5 }]), '전체 1절 · 5절에 도전합니다');
});
