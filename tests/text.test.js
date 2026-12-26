import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseText, normalize, verseText, allChunks, pickVerses } from '../app/js/text.js';

const md = `# 제목\n\n- 규칙 ## 아님\n\n---\n\n## 1\n가 나 / 다, / 라\n마 / 바\n\n## 2\n\n## 3절\r\n사/아 /  / 자\r\n`;

test('제목은 첫 번째 # 줄에서 읽는다', () => {
  assert.equal(parseText(md).title, '제목');
});

test('제목이 없으면 기본 제목을 쓴다', () => {
  assert.equal(parseText('## 1\n가').title, '암송');
});

test('본문이 빈 절은 건너뛴다', () => {
  assert.deepEqual(parseText(md).verses.map((v) => v.number), [1, 3]);
});

test('줄 하나가 화면 하나이고 / 가 조각을 나눈다', () => {
  assert.deepEqual(parseText(md).verses[0].lines, [['가 나', '다,', '라'], ['마', '바']]);
});

test('공백 없는 /, 빈 조각, CRLF, "3절" 제목을 받아들인다', () => {
  assert.deepEqual(parseText(md).verses[1].lines, [['사', '아', '자']]);
});

test('첫 절 제목 앞의 내용은 본문으로 읽지 않는다', () => {
  const t = parseText('# 제목\n규칙 / 설명\n## 1\n가 / 나');
  assert.deepEqual(t.verses, [{ number: 1, lines: [['가', '나']] }]);
});

test('빈 파일은 절이 없다', () => {
  assert.deepEqual(parseText('').verses, []);
});

test('normalize는 띄어쓰기와 문장부호를 지운다', () => {
  assert.equal(normalize('그리스도 안에서,'), '그리스도안에서');
  assert.equal(normalize(' “가” — 나.\n'), '가나');
});

test('normalize는 자모가 분리된 한글을 합친다', () => {
  assert.equal(normalize('가'), '가');
});

test('verseText는 조각과 줄을 공백 하나로 잇는다', () => {
  assert.equal(verseText(parseText(md).verses[0]), '가 나 다, 라 마 바');
});

test('allChunks는 장 전체의 조각을 순서대로 모은다', () => {
  assert.deepEqual(allChunks(parseText(md).verses), ['가 나', '다,', '라', '마', '바', '사', '아', '자']);
});

test('pickVerses는 절 번호가 범위 안인 절만 순서대로 남긴다', () => {
  const verses = [16, 17, 18, 23, 24].map((number) => ({ number, lines: [['가']] }));
  assert.deepEqual(pickVerses(verses, 17, 23).map((v) => v.number), [17, 18, 23]);
});

test('pickVerses: 범위에 드는 절이 없으면 빈 목록이다', () => {
  assert.deepEqual(pickVerses([{ number: 1, lines: [['가']] }], 17, 23), []);
});

test('실제 본문에서 17~23절을 고르면 7절이다', async () => {
  const { readFile } = await import('node:fs/promises');
  const md = await readFile(new URL('../app/ephesians1.md', import.meta.url), 'utf8');
  assert.deepEqual(pickVerses(parseText(md).verses, 17, 23).map((v) => v.number), [17, 18, 19, 20, 21, 22, 23]);
});
