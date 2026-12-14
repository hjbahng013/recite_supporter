// 전체 암송(타이핑)의 채점.
import { normalize } from './text.js';

export function sameText(a, b) {
  const na = normalize(a);
  return na !== '' && na === normalize(b);
}

// 문장부호만 지우고 띄어쓰기는 하나로 줄여서 남긴다.
function spacingForm(s) {
  return String(s)
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim()
    .split(/\s+/)
    .join(' ');
}

// 입력과 정답에서 서로 맞는 글자의 위치를 최장 공통 부분열로 찾는다.
function matchedIndexes(input, answer) {
  const a = Array.from(input);
  const b = Array.from(answer);
  const cols = b.length + 1;
  const table = new Uint16Array((a.length + 1) * cols);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * cols + j] =
        a[i] === b[j]
          ? table[(i + 1) * cols + j + 1] + 1
          : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }
  const inInput = new Set();
  const inAnswer = new Set();
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      inInput.add(i);
      inAnswer.add(j);
      i++;
      j++;
    } else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return { inInput, inAnswer };
}

// 글을 어절로 나누고, 어절의 모든 글자가 맞는 위치에 들어 있는지 표시한다.
function markWords(text, matched) {
  let offset = 0;
  return String(text)
    .split(/\s+/)
    .filter((word) => word !== '')
    .map((word) => {
      const length = Array.from(normalize(word)).length;
      let ok = true;
      for (let k = 0; k < length; k++) {
        if (!matched.has(offset + k)) ok = false;
      }
      offset += length;
      return { text: word, ok };
    });
}

// words: 본문의 어절 (ok가 false면 빠뜨렸거나 틀린 어절)
// typed: 내가 쓴 글의 어절 (ok가 false면 본문에 없는 글자가 든 어절)
export function gradeTyping(input, answer) {
  const normInput = normalize(input);
  const normAnswer = normalize(answer);
  const { inInput, inAnswer } = matchedIndexes(normInput, normAnswer);

  let verdict = 'wrong';
  if (normAnswer !== '' && normInput === normAnswer) {
    verdict = spacingForm(input) === spacingForm(answer) ? 'correct' : 'spacing';
  }
  return { verdict, words: markWords(answer, inAnswer), typed: markWords(input, inInput) };
}
