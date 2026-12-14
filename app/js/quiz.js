// 빈칸 채우기와 박스 나열하기의 문제를 만든다.
// rng는 0 이상 1 미만의 수를 돌려주는 함수다 (기본은 Math.random).
import { normalize } from './text.js';

const MAX_BLANKS = 3;
const CHOICE_COUNT = 4;
const SHUFFLE_TRIES = 10;

export function shuffle(items, rng = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickBlanks(lineLength, rng = Math.random) {
  const count = Math.min(MAX_BLANKS, Math.max(1, Math.round(lineLength / 3)), lineLength);
  const positions = Array.from({ length: lineLength }, (_, i) => i);
  return shuffle(positions, rng)
    .slice(0, count)
    .sort((a, b) => a - b);
}

export function buildChoices(answer, pool, rng = Math.random) {
  const used = new Set([normalize(answer)]);
  const wrong = [];
  for (const candidate of shuffle(pool, rng)) {
    if (wrong.length === CHOICE_COUNT - 1) break;
    const key = normalize(candidate);
    if (key === '' || used.has(key)) continue;
    used.add(key);
    wrong.push(candidate);
  }
  return shuffle([answer, ...wrong], rng);
}

// 오답 뒤의 보기. 방금 고른 오답 하나만 새 조각으로 바꾸고 순서를 섞는다.
// 보기를 모두 바꾸면 그대로 남는 하나가 정답이라는 것이 드러나기 때문이다.
export function replaceChoice(choices, wrongChoice, answer, pool, rng = Math.random) {
  const wrongKey = normalize(wrongChoice);
  const used = new Set([...choices, answer].map(normalize));
  const fresh = shuffle(pool, rng).find((candidate) => {
    const key = normalize(candidate);
    return key !== '' && !used.has(key);
  });
  const next =
    fresh === undefined || wrongKey === normalize(answer)
      ? [...choices]
      : choices.map((choice) => (normalize(choice) === wrongKey ? fresh : choice));
  return shuffle(next, rng);
}

export function shuffleBoxes(line, rng = Math.random) {
  const original = line.map(normalize).join('\n');
  let out = shuffle(line, rng);
  for (let i = 0; i < SHUFFLE_TRIES && out.map(normalize).join('\n') === original; i++) {
    out = shuffle(line, rng);
  }
  // 운이 나빠 계속 같은 순서가 나오면 한 칸 돌려서 순서를 바꾼다.
  if (line.length > 1 && out.map(normalize).join('\n') === original) {
    out = [...line.slice(1), line[0]];
  }
  return out;
}
